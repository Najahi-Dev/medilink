// CA-2: services at the clinic admin's own clinic (screen C7). Scoped by clinicScope (req.clinicId).
//
// Doctor assignment is stored on the doctor (Doctor.serviceIds), where an EMPTY list means "offers
// every service". Assigning from the service form keeps that rule consistent:
//  • ticking a doctor adds the service (a doctor who offers everything already has it);
//  • unticking a doctor who offers everything gives them an explicit list of every other active
//    service; unticking anyone else removes it from their list;
//  • nobody may be left with no services, because an empty list would silently mean "all" again.
const { body, param, query } = require("express-validator");
const { Appointment, Doctor, Service, TimeSlot } = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const { writeAudit, snapshot } = require("../services/auditService");

const TYPES = ["in_person", "online"];
const ACTIVE_BOOKING = ["pending", "confirmed", "arrived", "in_progress"];
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Services saved before CA-2 have no visit types: they allow both. */
const typesOf = (service) => (service.consultationTypes?.length ? service.consultationTypes : TYPES);
const offers = (doctor, serviceId) => !doctor.serviceIds?.length || doctor.serviceIds.some((id) => String(id) === String(serviceId));

const clinicDoctors = (clinicId) => Doctor.find({ clinicId, isActive: true }).populate("userId", "name").lean();

const present = (service, doctors, stats) => ({
  id: service._id,
  name: service.name,
  description: service.description || null,
  durationMinutes: service.durationMinutes,
  price: service.price ?? 0,
  consultationTypes: typesOf(service),
  isActive: service.isActive,
  doctors: doctors.filter((d) => offers(d, service._id)).map((d) => ({ id: d._id, name: d.userId?.name ?? "Doctor", offersAll: !d.serviceIds?.length })),
  upcomingAppointments: stats.upcoming.get(String(service._id)) || 0,
  bookings30d: stats.recent.get(String(service._id)) || 0,
  updatedAt: service.updatedAt,
});

const statsFor = async (clinicId) => {
  const now = new Date();
  const [upcoming, recent] = await Promise.all([
    Appointment.aggregate([
      { $match: { clinicId, startsAt: { $gt: now }, status: { $in: ACTIVE_BOOKING }, serviceId: { $ne: null } } },
      { $group: { _id: "$serviceId", count: { $sum: 1 } } },
    ]),
    Appointment.aggregate([
      { $match: { clinicId, startsAt: { $gte: new Date(now.getTime() - 30 * 86_400_000), $lte: now }, status: { $ne: "rescheduled" }, serviceId: { $ne: null } } },
      { $group: { _id: "$serviceId", count: { $sum: 1 } } },
    ]),
  ]);
  const toMap = (rows) => new Map(rows.map((r) => [String(r._id), r.count]));
  return { upcoming: toMap(upcoming), recent: toMap(recent) };
};

exports.list = asyncHandler(async (req, res) => {
  const filter = { clinicId: req.clinicId };
  if (req.query.status === "active") filter.isActive = true;
  if (req.query.status === "inactive") filter.isActive = false;
  if (req.query.search) filter.name = { $regex: escapeRegex(req.query.search.trim()), $options: "i" };
  const [services, doctors, stats, totals] = await Promise.all([
    Service.find(filter).sort({ isActive: -1, name: 1 }).lean(),
    clinicDoctors(req.clinicId),
    statsFor(req.clinicId),
    Service.aggregate([{ $match: { clinicId: req.clinicId } }, { $group: { _id: "$isActive", count: { $sum: 1 } } }]),
  ]);
  const count = (active) => totals.find((t) => t._id === active)?.count || 0;
  return response(res, 200, "Services", {
    items: services.map((s) => present(s, doctors, stats)),
    doctors: doctors.map((d) => ({ id: d._id, name: d.userId?.name ?? "Doctor", offersAll: !d.serviceIds?.length })),
    counts: { active: count(true), inactive: count(false) },
    currency: "LKR",
  });
});

/** Work out every doctor's new service list, refusing any change that leaves someone with none. */
const planAssignment = async (clinicId, serviceId, doctorIds) => {
  const doctors = await Doctor.find({ clinicId, isActive: true }).populate("userId", "name");
  const known = new Set(doctors.map((d) => String(d._id)));
  const unknown = doctorIds.filter((id) => !known.has(String(id)));
  if (unknown.length) throw new AppError("Choose doctors who work at this clinic", 422, "UNKNOWN_DOCTOR");
  const selected = new Set(doctorIds.map(String));
  const otherActive = (await Service.find({ clinicId, isActive: true, _id: { $ne: serviceId } }).select("_id").lean()).map((s) => s._id);

  const changes = [];
  const stranded = [];
  for (const doctor of doctors) {
    const ids = doctor.serviceIds.map(String);
    const has = !ids.length || ids.includes(String(serviceId));
    if (selected.has(String(doctor._id)) && !has) {
      changes.push({ doctor, serviceIds: [...doctor.serviceIds, serviceId] });
    } else if (!selected.has(String(doctor._id)) && has) {
      const next = ids.length ? doctor.serviceIds.filter((id) => String(id) !== String(serviceId)) : otherActive;
      if (!next.length) stranded.push(doctor.userId?.name ?? "A doctor");
      else changes.push({ doctor, serviceIds: next });
    }
  }
  if (stranded.length) {
    throw new AppError(
      `${stranded.join(", ")} would have no services left. Give ${stranded.length === 1 ? "them" : "each of them"} another service first.`,
      422,
      "DOCTOR_NEEDS_SERVICE",
      { doctors: stranded },
    );
  }
  return changes;
};

const applyAssignment = async (changes) => {
  for (const { doctor, serviceIds } of changes) {
    doctor.serviceIds = serviceIds;
    await doctor.save();
  }
  return changes.length;
};

const nameTaken = async (clinicId, name, exceptId) =>
  Service.exists({ clinicId, name: { $regex: `^${escapeRegex(name.trim())}$`, $options: "i" }, ...(exceptId ? { _id: { $ne: exceptId } } : {}) });

const fieldsFrom = (b) => {
  const fields = {};
  for (const key of ["name", "description", "durationMinutes", "price", "consultationTypes"]) if (b[key] !== undefined) fields[key] = b[key];
  if (fields.name) fields.name = fields.name.trim();
  if (fields.description !== undefined) fields.description = (fields.description || "").trim() || undefined;
  if (fields.consultationTypes) fields.consultationTypes = TYPES.filter((t) => fields.consultationTypes.includes(t));
  return fields;
};

exports.create = asyncHandler(async (req, res) => {
  if (await nameTaken(req.clinicId, req.body.name)) throw new AppError("This clinic already has a service with that name", 409, "SERVICE_NAME_TAKEN");
  const service = new Service({ ...fieldsFrom(req.body), clinicId: req.clinicId, isActive: true });
  const changes = req.body.doctorIds ? await planAssignment(req.clinicId, service._id, req.body.doctorIds) : [];
  await service.save();
  const assigned = await applyAssignment(changes);
  await writeAudit(req, { action: "service.created", entity: "Service", entityId: service._id, clinicId: req.clinicId, after: { ...snapshot(service), doctorIds: req.body.doctorIds } });
  return response(res, 201, "Service added", { id: service._id, doctorsUpdated: assigned });
});

exports.update = asyncHandler(async (req, res) => {
  const service = await Service.findOne({ _id: req.params.id, clinicId: req.clinicId });
  if (!service) throw new AppError("Service not found", 404);
  if (req.body.name && (await nameTaken(req.clinicId, req.body.name, service._id))) {
    throw new AppError("This clinic already has a service with that name", 409, "SERVICE_NAME_TAKEN");
  }
  const changes = req.body.doctorIds ? await planAssignment(req.clinicId, service._id, req.body.doctorIds) : [];
  const before = snapshot(service);
  Object.assign(service, fieldsFrom(req.body));
  await service.save();
  const assigned = await applyAssignment(changes);
  await writeAudit(req, { action: "service.updated", entity: "Service", entityId: service._id, clinicId: req.clinicId, before, after: { ...snapshot(service), doctorIds: req.body.doctorIds } });
  return response(res, 200, "Service saved", { id: service._id, doctorsUpdated: assigned });
});

/**
 * Deactivate or reactivate. Upcoming bookings for the service stay booked (they were valid when
 * made); the admin is told how many first (409 until `confirm: true`). Open slots stop pointing at
 * the service so they can still be booked for another one.
 */
exports.setActive = asyncHandler(async (req, res) => {
  const service = await Service.findOne({ _id: req.params.id, clinicId: req.clinicId });
  if (!service) throw new AppError("Service not found", 404);
  if (service.isActive === req.body.isActive) {
    return response(res, 200, service.isActive ? "The service is already active" : "The service is already inactive", { id: service._id });
  }
  let released = 0;
  if (!req.body.isActive) {
    const upcoming = await Appointment.countDocuments({ serviceId: service._id, startsAt: { $gt: new Date() }, status: { $in: ACTIVE_BOOKING } });
    const doctors = await clinicDoctors(req.clinicId);
    const onlyThis = doctors.filter((d) => d.serviceIds?.length && d.serviceIds.every((id) => String(id) === String(service._id)));
    if ((upcoming || onlyThis.length) && req.body.confirm !== true) {
      return response(res, 409, "Check what happens before deactivating", {
        upcomingAppointments: upcoming,
        doctorsWithOnlyThisService: onlyThis.map((d) => d.userId?.name ?? "Doctor"),
      });
    }
    const result = await TimeSlot.updateMany(
      { serviceId: service._id, startsAt: { $gt: new Date() }, status: "available" },
      { $unset: { serviceId: 1 } },
    );
    released = result.modifiedCount;
  }
  const before = snapshot(service);
  service.isActive = req.body.isActive;
  await service.save();
  await writeAudit(req, {
    action: service.isActive ? "service.reactivated" : "service.deactivated",
    entity: "Service",
    entityId: service._id,
    clinicId: req.clinicId,
    before,
    after: { ...snapshot(service), releasedSlots: released },
  });
  return response(res, 200, service.isActive ? "Service reactivated" : "Service deactivated", { id: service._id, releasedSlots: released });
});

const fields = (optional) => {
  const o = (chain) => (optional ? chain.optional() : chain);
  return [
    o(body("name")).isString().trim().isLength({ min: 2, max: 120 }).withMessage("Use 2 to 120 characters for the name"),
    body("description").optional({ values: "null" }).isString().trim().isLength({ max: 500 }).withMessage("Keep the description under 500 characters"),
    o(body("durationMinutes")).isInt({ min: 5, max: 240 }).withMessage("Choose a length from 5 to 240 minutes").toInt(),
    o(body("price")).isFloat({ min: 0, max: 1_000_000 }).withMessage("Enter a fee of 0 or more").toFloat(),
    o(body("consultationTypes")).isArray({ min: 1, max: 2 }).withMessage("Choose at least one visit type"),
    body("consultationTypes.*").isIn(TYPES),
    body("doctorIds").optional().isArray({ max: 200 }),
    body("doctorIds.*").isMongoId(),
    body(["clinicId", "isActive"]).not().exists().withMessage("Not allowed here"),
  ];
};

exports.validators = {
  list: [query("status").optional().isIn(["all", "active", "inactive"]), query("search").optional().isString().isLength({ max: 100 })],
  create: fields(false),
  update: [param("id").isMongoId(), ...fields(true)],
  active: [param("id").isMongoId(), body("isActive").isBoolean().toBoolean(), body("confirm").optional().isBoolean().toBoolean()],
};

exports.typesOf = typesOf;
