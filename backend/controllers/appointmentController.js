const { body, query } = require("express-validator");
const {
  User,
  Doctor,
  Clinic,
  Service,
  TimeSlot,
  DoctorAvailability,
  Appointment,
  ConsultationRecord,
  Payment,
} = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const pagination = require("../utils/pagination");
const { writeAudit } = require("../services/auditService");
const { holdSlot, bookAppointment, cancelAppointment, rescheduleAppointment } = require("../services/bookingService");
const { runInBackground } = require("../services/notificationService");
const { applyTimeOff } = require("../services/scheduleService");
const { qrFor } = require("../services/scanService");
const { generateSlotsForDoctor, ensureRollingSlotsForDoctor } = require("../services/slotService");
const { parseTime, toDateWithMinutes, overlaps, clinicOpen, clinicToday } = require("../utils/schedule");

// ASSUMPTION: Date range inputs are clinic calendar dates; weekly clock times use the clinic timezone.
// ASSUMPTION: Clinics without configured opening hours are treated as open every day.
const isClinicRole = (req) => ["clinic_admin", "receptionist"].includes(req.user.role);
const clinicFilter = (req) => (isClinicRole(req) ? { clinicId: req.clinicId } : {});
const clinicDateBounds = (date, timezone = "UTC") => {
  const startDay = new Date(`${date}T00:00:00.000Z`);
  const nextDay = new Date(startDay);
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);
  return [toDateWithMinutes(startDay, 0, timezone), toDateWithMinutes(nextDay, 0, timezone)];
};
const availableDoctorIdsForDate = async (date, clinics) => {
  const ids = new Set();
  for (const clinic of clinics) {
    const [start, end] = clinicDateBounds(date, clinic.timezone || "UTC");
    const doctorIds = await TimeSlot.distinct("doctorId", {
      clinicId: clinic._id,
      status: "available",
      startsAt: { $gte: start, $lt: end },
    });
    for (const id of doctorIds) ids.add(String(id));
  }
  return [...ids];
};
const getDoctorSlot = async (slotId, req) => {
  const filter = { _id: slotId };
  if (isClinicRole(req)) filter.clinicId = req.clinicId;
  const slot = await TimeSlot.findOne(filter);
  if (!slot) throw new AppError("Time slot not found", 404);
  return slot;
};

exports.searchDoctors = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const filter = { isActive: true };
  const activeClinics = await Clinic.find({ isActive: true }).select("_id timezone").lean();
  filter.clinicId = { $in: activeClinics.map((clinic) => clinic._id) };
  if (req.query.clinicId) filter.clinicId = { $eq: req.query.clinicId, $in: await Clinic.distinct("_id", { isActive: true }) };
  if (req.query.specializationId) filter.specializations = req.query.specializationId;
  if (req.query.serviceId) filter.serviceIds = req.query.serviceId;
  if (req.query.consultationType) filter.consultationTypes = req.query.consultationType;
  const date = req.query.date || (req.query.availability === "true" ? new Date().toISOString().slice(0, 10) : undefined);
  if (date) {
    const clinics = req.query.clinicId
      ? activeClinics.filter((clinic) => String(clinic._id) === String(req.query.clinicId))
      : activeClinics;
    filter._id = { $in: await availableDoctorIdsForDate(date, clinics) };
  }
  if (req.query.search) {
    const userIds = await User.find({ role: "doctor", name: { $regex: req.query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } }).distinct("_id");
    filter.userId = { $in: userIds };
  }
  const total = await Doctor.countDocuments(filter);
  const order = req.query.sortOrder === "asc" ? 1 : -1;
  const sortBy = req.query.sortBy || "createdAt";
  let doctors;
  if (sortBy === "availability") {
    doctors = await Doctor.find(filter).populate("userId", "name").populate("clinicId", "name code")
      .populate("specializations", "name").lean();
    const clinicIds = [...new Set(doctors.map((item) => String(item.clinicId)))];
    const clinics = await Clinic.find({ _id: { $in: clinicIds } }).select("_id timezone").lean();
    const slots = [];
    for (const clinic of clinics) {
      const bounds = date ? clinicDateBounds(date, clinic.timezone || "UTC") : [new Date(), undefined];
      slots.push(...await TimeSlot.find({
        clinicId: clinic._id,
        doctorId: { $in: doctors.filter((item) => String(item.clinicId) === String(clinic._id)).map((item) => item._id) },
        status: "available",
        startsAt: { $gte: bounds[0], ...(bounds[1] ? { $lt: bounds[1] } : {}) },
      }).sort({ startsAt: 1 }).select("doctorId startsAt").lean());
    }
    const firstSlot = new Map();
    for (const slot of slots) if (!firstSlot.has(String(slot.doctorId))) firstSlot.set(String(slot.doctorId), slot.startsAt);
    doctors.sort((a, b) => ((firstSlot.get(String(a._id)) || Infinity) - (firstSlot.get(String(b._id)) || Infinity)) * order);
    doctors = doctors.slice(skip, skip + limit);
  } else if (sortBy === "name") {
    const userIds = await User.find({ role: "doctor" }).sort({ name: order }).distinct("_id");
    const sortPosition = new Map(userIds.map((id, index) => [String(id), index]));
    doctors = await Doctor.find(filter).populate("userId", "name").populate("clinicId", "name code")
      .populate("specializations", "name").lean();
    doctors = doctors.sort((a, b) => (sortPosition.get(String(a.userId?._id)) ?? Number.MAX_SAFE_INTEGER)
      - (sortPosition.get(String(b.userId?._id)) ?? Number.MAX_SAFE_INTEGER)).slice(skip, skip + limit);
  } else {
    const allowedSort = ["createdAt", "consultationDurationMinutes"];
    const sort = allowedSort.includes(sortBy) ? { [sortBy]: order } : { createdAt: -1 };
    doctors = await Doctor.find(filter).sort(sort).populate("userId", "name").populate("clinicId", "name code")
      .populate("specializations", "name").skip(skip).limit(limit).lean();
  }
  return response(res, 200, "Doctors retrieved", { items: doctors, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.searchServices = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = pagination(req.query);
  const filter = { isActive: true, clinicId: { $in: await Clinic.distinct("_id", { isActive: true }) } };
  if (req.query.clinicId) filter.clinicId = { $eq: req.query.clinicId, $in: await Clinic.distinct("_id", { isActive: true }) };
  if (req.query.search) filter.name = { $regex: req.query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  const [items, total] = await Promise.all([
    Service.find(filter).sort(sort).skip(skip).limit(limit).populate("clinicId", "name code").lean(),
    Service.countDocuments(filter),
  ]);
  return response(res, 200, "Services retrieved", { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.doctorProfile = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findOne({ _id: req.params.id, isActive: true })
    .populate("userId", "name")
    .populate("clinicId", "name address phone timezone openingHours holidays isActive")
    .populate("specializations", "name")
    .populate("serviceIds", "name durationMinutes price")
    .lean();
  if (!doctor) throw new AppError("Doctor not found", 404);
  if (!doctor.clinicId?.isActive) throw new AppError("Doctor not found", 404);
  const bounds = req.query.date ? clinicDateBounds(req.query.date, doctor.clinicId.timezone || "UTC") : null;
  const { page, limit, skip } = pagination(req.query);
  const slotFilter = {
    doctorId: doctor._id,
    status: "available",
    startsAt: { $gte: bounds ? bounds[0] : new Date(), ...(bounds ? { $lt: bounds[1] } : {}) },
  };
  const [slots, total] = await Promise.all([
    TimeSlot.find(slotFilter).sort({ startsAt: 1 }).skip(skip).limit(limit).lean(),
    TimeSlot.countDocuments(slotFilter),
  ]);
  return response(res, 200, "Doctor profile retrieved", {
    doctor,
    freeSlots: slots,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

exports.listAvailability = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = pagination(req.query);
  const filter = {};
  if (req.user.role === "doctor") {
    const doctor = await Doctor.findOne({ userId: req.user._id, isActive: true }).select("_id");
    if (!doctor) throw new AppError("Doctor profile not found", 403);
    if (req.query.doctorId && String(req.query.doctorId) !== String(doctor._id)) {
      throw new AppError("Doctors can only view their own schedule", 403);
    }
    filter.doctorId = doctor._id;
  } else if (req.query.doctorId) filter.doctorId = req.query.doctorId;
  if (req.clinicId) filter.clinicId = req.clinicId;
  if (req.query.type) filter.type = req.query.type;
  if (req.query.startDate || req.query.endDate) {
    filter.$or = [
      { type: "weekly" },
      {
        type: { $in: ["leave", "block"] },
        ...(req.query.startDate ? { endAt: { $gte: new Date(req.query.startDate) } } : {}),
        ...(req.query.endDate ? { startAt: { $lte: new Date(req.query.endDate) } } : {}),
      },
    ];
  }
  const [items, total] = await Promise.all([
    DoctorAvailability.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    DoctorAvailability.countDocuments(filter),
  ]);
  return response(res, 200, "Availability retrieved", { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

// Doctor portal: own weekly availability and basic schedule settings. Doctors never choose their
// Mongo doctorId; it is resolved from the signed-in user and clinic scope.
exports.myWeeklyAvailability = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findOne({ userId: req.user._id, clinicId: req.clinicId, isActive: true }).lean();
  if (!doctor) throw new AppError("Doctor profile not found", 403);
  const [clinic, rules, blocked] = await Promise.all([
    Clinic.findById(req.clinicId).select("name timezone").lean(),
    DoctorAvailability.find({ doctorId: doctor._id, type: "weekly", isActive: true }).sort({ dayOfWeek: 1, startTime: 1 }).lean(),
    DoctorAvailability.find({
      doctorId: doctor._id,
      clinicId: req.clinicId,
      type: { $in: ["leave", "block"] },
      isActive: true,
      endAt: { $gt: new Date() },
    }).sort({ startAt: 1 }).lean(),
  ]);
  const timezone = clinic?.timezone || "UTC";
  return response(res, 200, "Weekly availability retrieved", {
    doctorId: String(doctor._id),
    clinicName: clinic?.name ?? null,
    timezone,
    today: clinicToday(timezone).toISOString().slice(0, 10),
    slotMinutes: doctor.consultationDurationMinutes || 30,
    rules: rules.map((rule) => ({
      dayOfWeek: rule.dayOfWeek,
      startTime: rule.startTime,
      endTime: rule.endTime,
    })),
    blocked: blocked.map((block) => ({
      id: String(block._id),
      type: block.type,
      startAt: block.startAt,
      endAt: block.endAt,
      reason: block.reason || (block.type === "leave" ? "Leave" : "Blocked time"),
      note: block.note || null,
    })),
  });
});

exports.blockMyTime = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findOne({ userId: req.user._id, clinicId: req.clinicId, isActive: true });
  if (!doctor) throw new AppError("Doctor profile not found", 403);
  const clinic = await Clinic.findById(req.clinicId).lean();
  if (!clinic) throw new AppError("Clinic not found", 404);
  const timezone = clinic.timezone || "UTC";
  const { startDate, endDate, allDay } = req.body;
  if (endDate < startDate) throw new AppError("The end date must be on or after the start date", 422, "INVALID_RANGE");

  const startMinutes = allDay ? 0 : parseTime(req.body.startTime);
  const startAt = toDateWithMinutes(new Date(`${startDate}T00:00:00Z`), startMinutes, timezone);
  const dayAfterEnd = new Date(`${endDate}T00:00:00Z`);
  dayAfterEnd.setUTCDate(dayAfterEnd.getUTCDate() + 1);
  const endAt = allDay
    ? toDateWithMinutes(dayAfterEnd, 0, timezone)
    : toDateWithMinutes(new Date(`${endDate}T00:00:00Z`), parseTime(req.body.endTime), timezone);

  if (endAt <= startAt) throw new AppError("The end must be after the start", 422, "INVALID_RANGE");
  if (endAt <= new Date()) throw new AppError("Choose time that hasn't ended yet", 422, "INVALID_RANGE");
  if (endAt - startAt > 92 * 86_400_000) throw new AppError("Block time for 3 months or less at a time", 422, "INVALID_RANGE");

  let cancelled = 0;
  let action = req.body.action;
  if (action === "block_cancel") {
    const clashing = await Appointment.find({
      doctorId: doctor._id,
      startsAt: { $lt: endAt },
      endsAt: { $gt: startAt },
      status: { $in: ["pending", "confirmed", "arrived"] },
    }).select("_id").lean();
    for (const appointment of clashing) {
      await cancelAppointment({
        appointmentId: appointment._id,
        actor: req.user,
        reason: req.body.reason ? `The doctor is unavailable: ${req.body.reason}` : "The doctor is unavailable",
        clinicId: req.clinicId,
        enforcePolicy: false,
      });
    }
    cancelled = clashing.length;
    action = undefined;
  }

  const leaveReasons = new Set(["Annual leave", "Sick leave", "Conference", "Training"]);
  const type = leaveReasons.has(req.body.reason) ? "leave" : "block";
  const result = await applyTimeOff({
    req,
    doctor,
    type,
    startAt,
    endAt,
    reason: req.body.reason,
    note: req.body.note,
    action,
  });
  return response(res, 201, cancelled ? "Time blocked and the clashing appointments cancelled" : result.affectedAppointments.length ? "Time blocked and the patients told" : "Time blocked", {
    id: result.block?._id,
    startAt,
    endAt,
    cancelled,
    notified: action === "block_notify" ? result.affectedAppointments.length : 0,
  });
});

exports.removeMyTimeOff = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findOne({ userId: req.user._id, clinicId: req.clinicId, isActive: true }).lean();
  if (!doctor) throw new AppError("Doctor profile not found", 403);
  const block = await DoctorAvailability.findOne({
    _id: req.params.id,
    doctorId: doctor._id,
    clinicId: req.clinicId,
    type: { $in: ["leave", "block"] },
    isActive: true,
  });
  if (!block) throw new AppError("Blocked period not found", 404);

  block.isActive = false;
  await block.save();
  await TimeSlot.deleteMany({
    doctorId: block.doctorId,
    startsAt: { $lt: block.endAt, $gt: new Date() },
    endsAt: { $gt: block.startAt },
    status: "blocked",
  });
  await ensureRollingSlotsForDoctor(doctor);
  await writeAudit(req, {
    action: "schedule.time_off.removed",
    entity: "DoctorAvailability",
    entityId: block._id,
    clinicId: req.clinicId,
    before: block,
  });
  return response(res, 200, "Blocked period removed", { id: block._id });
});

// Reuse the clinic schedule controller's replacement implementation so the doctor portal gets the
// same clinic-hours validation, conflict handling, slot regeneration and audit trail.
exports.saveMyWeeklyAvailability = asyncHandler(async (req, res, next) => {
  const doctor = await Doctor.findOne({ userId: req.user._id, clinicId: req.clinicId, isActive: true }).select("_id").lean();
  if (!doctor) throw new AppError("Doctor profile not found", 403);
  req.params.doctorId = String(doctor._id);
  const clinicSchedules = require("./clinicScheduleController");
  await clinicSchedules.saveWeekly(req, res, next);
});

exports.holdSlot = asyncHandler(async (req, res) => {
  const slot = await getDoctorSlot(req.body.slotId, req);
  const held = await holdSlot({ slotId: slot._id, userId: req.user._id, clinicId: req.clinicId });
  return response(res, 200, "Slot held temporarily", held);
});

exports.book = asyncHandler(async (req, res) => {
  const patientId = req.user.role === "patient" ? req.user._id : req.body.patientId;
  if (!patientId) throw new AppError("patientId is required for reception booking", 422);
  const clinicId = isClinicRole(req) ? req.clinicId : undefined;
  const appointment = await bookAppointment({
    slotId: req.body.slotId,
    patientId,
    bookedBy: req.user._id,
    clinicId,
    serviceId: req.body.serviceId,
    consultationType: req.body.consultationType,
    reason: req.body.reason,
    bookingSource: req.user.role === "patient" ? "online" : req.body.bookingSource || "reception",
  });
  await writeAudit(req, { action: "appointment.booked", entity: "Appointment", entityId: appointment._id, after: appointment, clinicId: appointment.clinicId });
  return response(res, 201, "Appointment booked", appointment);
});

exports.reschedule = asyncHandler(async (req, res) => {
  const filter = { _id: req.params.id };
  if (req.user.role === "patient") filter.patientId = req.user._id;
  if (isClinicRole(req)) filter.clinicId = req.clinicId;
  const before = await Appointment.findOne(filter);
  if (!before) throw new AppError("Appointment not found", 404);
  const appointment = await rescheduleAppointment({
    appointmentId: before._id,
    newSlotId: req.body.slotId,
    actor: req.user,
    clinicId: isClinicRole(req) ? req.clinicId : undefined,
    reason: req.body.reason,
  });
  await writeAudit(req, { action: "appointment.rescheduled", entity: "Appointment", entityId: appointment._id, before, after: appointment, clinicId: appointment.clinicId });
  return response(res, 200, "Appointment rescheduled", appointment);
});

exports.cancel = asyncHandler(async (req, res) => {
  const filter = { _id: req.params.id };
  if (req.user.role === "patient") filter.patientId = req.user._id;
  let doctorId;
  if (req.user.role === "doctor") {
    const doctor = await Doctor.findOne({ userId: req.user._id, isActive: true });
    if (!doctor) throw new AppError("Doctor profile not found", 403);
    filter.doctorId = doctor._id;
    doctorId = doctor._id;
  }
  if (isClinicRole(req)) filter.clinicId = req.clinicId;
  const before = await Appointment.findOne(filter);
  if (!before) throw new AppError("Appointment not found", 404);
  const appointment = await cancelAppointment({
    appointmentId: before._id,
    actor: req.user,
    reason: req.body.reason,
    clinicId: isClinicRole(req) ? req.clinicId : undefined,
    doctorId,
    enforcePolicy: req.user.role === "patient",
    requestedBy: isClinicRole(req) ? req.body.requestedBy : undefined,
  });
  await writeAudit(req, { action: "appointment.cancelled", entity: "Appointment", entityId: appointment._id, before, after: appointment, clinicId: appointment.clinicId });
  return response(res, 200, "Appointment cancelled", appointment);
});

exports.changeStatus = asyncHandler(async (req, res) => {
  const permitted = ["confirmed", "arrived", "no_show", "completed", "in_progress"];
  if (!permitted.includes(req.body.status)) throw new AppError("Unsupported appointment status", 422);
  const filter = { _id: req.params.id, ...clinicFilter(req) };
  let previousStatus;
  if (req.user.role === "doctor") {
    const doctor = await Doctor.findOne({ userId: req.user._id });
    if (!doctor) throw new AppError("Doctor profile not found", 403);
    filter.doctorId = doctor._id;
  }
  const before = await Appointment.findOne(filter);
  if (!before) throw new AppError("Appointment not found", 404);
  if (["cancelled", "completed", "no_show"].includes(before.status)) throw new AppError("Appointment is already closed", 409);
  const allowedTransitions = {
    pending: ["confirmed", "arrived", "no_show"],
    confirmed: ["arrived", "no_show"],
    arrived: ["in_progress", "completed", "no_show"],
    in_progress: ["completed"],
  };
  if (!allowedTransitions[before.status]?.includes(req.body.status)) {
    throw new AppError(`Cannot change appointment from ${before.status} to ${req.body.status}`, 409);
  }
  if (req.body.status === "no_show" && before.endsAt > new Date()) {
    throw new AppError("An appointment cannot be marked no-show before its scheduled end", 422);
  }
  previousStatus = before.status;
  before.status = req.body.status;
  if (req.body.status === "arrived") before.checkedInAt = new Date();
  before.statusHistory.push({ status: req.body.status, at: new Date(), by: req.user._id });
  if (["completed", "no_show"].includes(req.body.status)) before.activeSlotKey = undefined;
  await before.save();
  await writeAudit(req, { action: `appointment.${req.body.status}`, entity: "Appointment", entityId: before._id, before: { status: previousStatus }, after: before, clinicId: before.clinicId });
  return response(res, 200, `Appointment marked ${req.body.status}`, before);
});

exports.myAppointments = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = pagination(req.query);
  const filter = { patientId: req.user._id };
  const now = new Date();
  if (req.query.group === "upcoming") filter.startsAt = { $gte: now };
  else if (req.query.group === "previous") filter.startsAt = { $lt: now };
  else if (req.query.group === "cancelled") filter.status = "cancelled";
  const [items, total] = await Promise.all([
    Appointment.find(filter).sort(sort).skip(skip).limit(limit).populate("doctorId").populate("clinicId", "name address").populate("serviceId", "name").lean(),
    Appointment.countDocuments(filter),
  ]);
  return response(res, 200, "Appointments retrieved", { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

const doctorPaidVisibilityClause = async (doctorId, clinicId) => {
  const [paidServiceIds, doctorAppointmentIds] = await Promise.all([
    Service.distinct("_id", { clinicId, price: { $gt: 0 } }),
    Appointment.distinct("_id", { doctorId, clinicId }),
  ]);
  if (!paidServiceIds.length) return null;
  const paidAppointmentIds = doctorAppointmentIds.length
    ? await Payment.distinct("appointmentId", { appointmentId: { $in: doctorAppointmentIds }, status: "paid" })
    : [];
  return {
    $or: [
      { _id: { $in: paidAppointmentIds } },
      { serviceId: null },
      { serviceId: { $exists: false } },
      { serviceId: { $nin: paidServiceIds } },
    ],
  };
};

exports.doctorPaidVisibilityClause = doctorPaidVisibilityClause;

exports.doctorAppointments = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findOne({ userId: req.user._id, isActive: true }).select("_id clinicId");
  if (!doctor) throw new AppError("Doctor profile not found", 403);
  const filter = { doctorId: doctor._id, clinicId: doctor.clinicId };
  const paidClause = await doctorPaidVisibilityClause(doctor._id, doctor.clinicId);
  if (paidClause) filter.$and = [paidClause];
  if (req.query.status) filter.status = req.query.status;
  if (req.query.consultationType) filter.consultationType = req.query.consultationType;
  if (req.query.startDate || req.query.endDate) {
    filter.startsAt = {
      ...(req.query.startDate ? { $gte: new Date(req.query.startDate) } : {}),
      ...(req.query.endDate ? { $lte: new Date(req.query.endDate) } : {}),
    };
  }
  if (req.query.patientSearch) {
    const escaped = req.query.patientSearch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.patientId = {
      $in: await User.find({
        role: "patient",
        $or: ["name", "patientId", "mobile"].map((field) => ({ [field]: { $regex: escaped, $options: "i" } })),
      }).distinct("_id")
    };
  }
  const { page, limit, skip, sort } = pagination(req.query);
  const [items, total] = await Promise.all([
    Appointment.find(filter).sort(sort).skip(skip).limit(limit)
      .populate("patientId", "name patientId mobile email")
      .populate("clinicId", "name address")
      .populate("serviceId", "name price")
      .lean(),
    Appointment.countDocuments(filter),
  ]);
  return response(res, 200, "Doctor appointments retrieved", {
    items,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

exports.doctorAppointmentDetail = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findOne({ userId: req.user._id, isActive: true }).select("_id clinicId");
  if (!doctor) throw new AppError("Doctor profile not found", 403);
  const appointment = await Appointment.findOne({
    _id: req.params.id,
    doctorId: doctor._id,
    clinicId: doctor.clinicId,
  })
    .populate("patientId", "name patientId mobile email")
    .populate("clinicId", "name address")
    .populate("serviceId", "name price")
    .lean();
  if (!appointment) throw new AppError("Appointment not found", 404);
  if (Number(appointment.serviceId?.price) > 0) {
    const paid = await Payment.exists({ appointmentId: appointment._id, status: "paid" });
    if (!paid) throw new AppError("This appointment is awaiting payment at reception", 403, "PAYMENT_REQUIRED");
  }
  const consultation = await ConsultationRecord.findOne({ appointmentId: appointment._id }).lean();
  return response(res, 200, "Doctor appointment retrieved", {
    appointment,
    consultation,
  });
});

exports.clinicSchedule = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = pagination(req.query);
  const filter = { clinicId: req.clinicId };
  if (req.query.date) {
    const start = new Date(`${req.query.date}T00:00:00.000Z`);
    const end = new Date(`${req.query.date}T23:59:59.999Z`);
    filter.startsAt = { $gte: start, $lte: end };
  }
  if (req.query.doctorId) filter.doctorId = req.query.doctorId;
  if (req.query.status) filter.status = req.query.status;
  const [items, total] = await Promise.all([
    Appointment.find(filter).sort(sort).skip(skip).limit(limit).populate("patientId", "name patientId mobile").populate("doctorId").populate("serviceId", "name").lean(),
    Appointment.countDocuments(filter),
  ]);
  return response(res, 200, "Clinic schedule retrieved", { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.printSlip = asyncHandler(async (req, res) => {
  const filter = { _id: req.params.id };
  if (req.user.role === "patient") filter.patientId = req.user._id;
  if (req.user.role === "doctor") {
    const doctor = await Doctor.findOne({ userId: req.user._id });
    if (!doctor) throw new AppError("Doctor profile not found", 403);
    filter.doctorId = doctor._id;
  }
  if (isClinicRole(req)) filter.clinicId = req.clinicId;
  const appointment = await Appointment.findOne(filter)
    .populate("patientId", "name patientId mobile")
    .populate({ path: "doctorId", populate: { path: "userId", select: "name" } })
    .populate("clinicId", "name address phone timezone")
    .populate("serviceId", "name price")
    .lean();
  if (!appointment) throw new AppError("Appointment not found", 404);
  // The appointment QR on the slip: reception scans it at check-in, the doctor at the visit.
  return response(res, 200, "Print slip data", { ...appointment, qr: await qrFor(appointment) });
});

exports.saveAvailability = asyncHandler(async (req, res) => {
  const doctor = req.user.role === "doctor"
    ? await Doctor.findOne({ userId: req.user._id, isActive: true })
    : await Doctor.findById(req.body.doctorId);
  if (!doctor || (req.user.role === "doctor"
    && String(req.body.doctorId).toLowerCase() !== String(doctor._id).toLowerCase())) {
    throw new AppError("Doctor not found or schedule access denied", 404);
  }
  if (isClinicRole(req) && String(doctor.clinicId) !== String(req.clinicId)) throw new AppError("Forbidden clinic scope", 403);
  if (req.body.type === "weekly") {
    const startMinute = parseTime(req.body.startTime);
    const endMinute = parseTime(req.body.endTime);
    if (endMinute <= startMinute) throw new AppError("Availability end time must be after start time", 422);
    const existing = await DoctorAvailability.find({ doctorId: doctor._id, type: "weekly", dayOfWeek: req.body.dayOfWeek, isActive: true }).lean();
    const overlap = existing.find((rule) => overlaps(startMinute, endMinute, parseTime(rule.startTime), parseTime(rule.endTime)));
    if (overlap) throw new AppError("Weekly availability overlaps an existing schedule", 409);
  } else {
    // Leave / blocked time: same conflict handling as the block endpoint (screen D7).
    const result = await applyTimeOff({
      req,
      doctor,
      type: req.body.type,
      startAt: req.body.startAt,
      endAt: req.body.endAt,
      reason: req.body.reason,
      action: req.body.action,
    });
    if (result.outcome === "cancelled") {
      return response(res, 200, "No changes made", { affectedAppointments: result.affectedAppointments });
    }
    return response(res, 201, "Time off saved", result.block);
  }
  const { action: _action, ...fields } = req.body;
  const availability = await DoctorAvailability.create({ ...fields, clinicId: doctor.clinicId });
  await writeAudit(req, { action: `availability.${availability.type}.created`, entity: "DoctorAvailability", entityId: availability._id, after: availability, clinicId: doctor.clinicId });
  // Make the new hours bookable straight away instead of waiting for the daily slot job.
  runInBackground("slots:availability", () => ensureRollingSlotsForDoctor(doctor));
  return response(res, 201, "Availability saved", availability);
});

exports.blockDoctorTime = asyncHandler(async (req, res) => {
  const { doctorId, startAt, endAt, action, reason, type } = req.body;
  const doctor = await Doctor.findById(doctorId);
  if (!doctor || (isClinicRole(req) && String(doctor.clinicId) !== String(req.clinicId))) throw new AppError("Doctor not found in this clinic", 404);
  if (req.user.role === "doctor" && String(doctor.userId) !== String(req.user._id)) {
    throw new AppError("Doctors can only block their own time", 403);
  }
  const result = await applyTimeOff({ req, doctor, type: type || "block", startAt, endAt, reason, action });
  if (result.outcome === "cancelled") {
    return response(res, 200, "Block cancelled; no changes made", { affectedAppointments: result.affectedAppointments });
  }
  return response(res, 201, result.affectedAppointments.length
    ? "Time blocked and affected patients notified"
    : "Time blocked", { block: result.block, affectedAppointments: result.affectedAppointments });
});

exports.generateSlots = asyncHandler(async (req, res) => {
  const start = new Date(`${req.body.startDate}T00:00:00.000Z`);
  const end = new Date(`${req.body.endDate}T23:59:59.999Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end || (end - start) > 31 * 86400_000) {
    throw new AppError("Invalid range; generate slots for no more than 31 days", 422);
  }
  const doctor = await Doctor.findById(req.body.doctorId);
  if (!doctor || (isClinicRole(req) && String(doctor.clinicId) !== String(req.clinicId))) throw new AppError("Doctor not found in this clinic", 404);
  const service = req.body.serviceId ? await Service.findOne({ _id: req.body.serviceId, clinicId: doctor.clinicId, isActive: true }) : null;
  if (req.body.serviceId && !service) throw new AppError("Active service not found in this clinic", 404);
  if (service && doctor.serviceIds.length && !doctor.serviceIds.some((id) => String(id) === String(service._id))) {
    throw new AppError("Service is not available for this doctor", 422);
  }
  const clinic = await Clinic.findOne({ _id: doctor.clinicId, isActive: true }).lean();
  if (!clinic) throw new AppError("Active clinic not found", 404);
  const generated = await generateSlotsForDoctor({
    doctor,
    clinic,
    startDate: start,
    endDate: end,
    service,
    durationMinutes: req.body.durationMinutes,
  });
  return response(res, 201, "Slots generated", { generated });
});

exports.availabilityConflicts = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findById(req.params.doctorId);
  if (!doctor || (isClinicRole(req) && String(doctor.clinicId) !== String(req.clinicId))) throw new AppError("Doctor not found in this clinic", 404);
  if (req.user.role === "doctor" && String(doctor.userId) !== String(req.user._id)) {
    throw new AppError("Doctors can only view their own schedule", 403);
  }
  const start = new Date(req.query.startDate);
  const end = new Date(req.query.endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) throw new AppError("Invalid conflict-check date range", 422);
  const [rules, appointments, clinic] = await Promise.all([
    DoctorAvailability.find({ doctorId: doctor._id, isActive: true }).lean(),
    Appointment.find({ doctorId: doctor._id, startsAt: { $lt: end }, endsAt: { $gt: start }, status: { $in: ["pending", "confirmed"] } }).lean(),
    Clinic.findById(doctor.clinicId).lean(),
  ]);
  const conflicts = [];
  for (const appointment of appointments) {
    const startAt = new Date(appointment.startsAt);
    const endAt = new Date(appointment.endsAt);
    if (rules.some((rule) => ["leave", "block"].includes(rule.type) && overlaps(
      startAt.getTime(), endAt.getTime(), new Date(rule.startAt).getTime(), new Date(rule.endAt).getTime(),
    ))) conflicts.push({ appointmentId: appointment._id, type: "leave_or_block", startsAt: startAt });
    const localDate = new Intl.DateTimeFormat("en-CA", { timeZone: clinic.timezone || "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(startAt);
    const localDay = new Date(`${localDate}T00:00:00.000Z`);
    const localMinutes = Number(new Intl.DateTimeFormat("en-GB", { timeZone: clinic.timezone || "UTC", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(startAt).slice(0, 2)) * 60
      + Number(new Intl.DateTimeFormat("en-GB", { timeZone: clinic.timezone || "UTC", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(startAt).slice(3, 5));
    const duration = Math.max(1, Math.round((endAt - startAt) / 60_000));
    if (!clinicOpen(clinic, localDay, localMinutes, localMinutes + duration)) {
      conflicts.push({ appointmentId: appointment._id, type: "clinic_closed", startsAt: startAt });
    }
  }
  const orderedAppointments = [...appointments].sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));
  for (let index = 1; index < orderedAppointments.length; index += 1) {
    const previous = orderedAppointments[index - 1];
    const current = orderedAppointments[index];
    if (new Date(previous.endsAt) > new Date(current.startsAt)) {
      conflicts.push({ appointmentId: current._id, conflictingAppointmentId: previous._id, type: "appointment_overlap", startsAt: current.startsAt });
    }
  }
  const weeklyOverlaps = [];
  const weekly = rules.filter((item) => item.type === "weekly");
  for (let index = 0; index < weekly.length; index += 1) {
    for (let compare = index + 1; compare < weekly.length; compare += 1) {
      if (weekly[index].dayOfWeek !== weekly[compare].dayOfWeek) continue;
      if (overlaps(parseTime(weekly[index].startTime), parseTime(weekly[index].endTime), parseTime(weekly[compare].startTime), parseTime(weekly[compare].endTime))) {
        weeklyOverlaps.push({ type: "weekly_schedule_overlap", availabilityIds: [weekly[index]._id, weekly[compare]._id], dayOfWeek: weekly[index].dayOfWeek });
      }
    }
  }
  return response(res, 200, "Schedule conflicts retrieved", { conflicts, weeklyOverlaps, rules, clinicClosedDays: clinic?.holidays || [] });
});

exports.copyWeek = asyncHandler(async (req, res) => {
  const { doctorId, sourceWeek, targetWeek } = req.body;
  const doctor = await Doctor.findById(doctorId);
  if (!doctor || (isClinicRole(req) && String(doctor.clinicId) !== String(req.clinicId))) throw new AppError("Doctor not found in this clinic", 404);
  const source = new Date(sourceWeek);
  const target = new Date(targetWeek);
  const sourceEnd = new Date(source.getTime() + 7 * 86400_000);
  const targetEnd = new Date(target.getTime() + 7 * 86400_000);
  const existing = await DoctorAvailability.find({
    doctorId,
    type: "weekly",
    $and: [
      { $or: [{ effectiveFrom: { $gte: source, $lt: sourceEnd } }, { effectiveFrom: null }] },
      { $or: [{ effectiveTo: { $gte: source } }, { effectiveTo: null }] },
    ],
  }).lean();
  const destination = await DoctorAvailability.findOne({
    doctorId,
    type: "weekly",
    $and: [
      { $or: [{ effectiveFrom: { $lt: targetEnd } }, { effectiveFrom: null }] },
      { $or: [{ effectiveTo: { $gte: target } }, { effectiveTo: null }] },
    ],
  });
  if (destination) throw new AppError("Target week already has availability rules", 409);
  const copies = existing.map(({ dayOfWeek, startTime, endTime }) => ({
    doctorId,
    clinicId: doctor.clinicId,
    type: "weekly",
    dayOfWeek,
    startTime,
    endTime,
    effectiveFrom: target,
    effectiveTo: new Date(targetEnd.getTime() - 1),
  }));
  if (copies.length) await DoctorAvailability.insertMany(copies);
  return response(res, 201, "Availability week copied", { copied: copies.length });
});

exports.validators = {
  slot: [body("slotId").isMongoId()],
  book: [
    body("slotId").isMongoId(),
    body("patientId").optional().isMongoId(),
    body("serviceId").optional().isMongoId(),
    body("consultationType").optional().isIn(["in_person", "online"]),
    body("reason").optional().trim().isLength({ max: 1000 }),
    body("bookingSource").optional().isIn(["reception", "phone", "walk_in"]),
  ],
  cancel: [body("reason").trim().isLength({ min: 3, max: 1000 }), body("requestedBy").optional().isIn(["patient", "clinic"])],
  doctorAppointments: [
    query("status").optional().isIn(["pending", "confirmed", "arrived", "in_progress", "completed", "cancelled", "no_show", "rescheduled"]),
    query("consultationType").optional().isIn(["in_person", "online"]),
    query("startDate").optional().isISO8601(),
    query("endDate").optional().isISO8601(),
    query("patientSearch").optional().trim().isLength({ max: 120 }),
  ],
  reschedule: [body("slotId").isMongoId(), body("reason").optional().trim().isLength({ max: 1000 })],
  status: [body("status").isIn(["confirmed", "arrived", "no_show", "completed", "in_progress"])],
  availability: [
    body("doctorId").isMongoId(),
    body("type").isIn(["weekly", "leave", "block"]),
    body("dayOfWeek").if(body("type").equals("weekly")).isInt({ min: 0, max: 6 }).toInt(),
    body("startTime").if(body("type").equals("weekly")).matches(/^([01]\d|2[0-3]):[0-5]\d$/),
    body("endTime").if(body("type").equals("weekly")).matches(/^([01]\d|2[0-3]):[0-5]\d$/),
    body("startAt").if(body("type").isIn(["leave", "block"])).isISO8601(),
    body("endAt").if(body("type").isIn(["leave", "block"])).isISO8601(),
    body("action").optional().isIn(["block_notify", "reschedule_first", "cancel_block"]),
    body("reason").optional().trim().isLength({ max: 500 }),
  ],
  block: [
    body("doctorId").isMongoId(),
    body("startAt").isISO8601(),
    body("endAt").isISO8601(),
    body("type").optional().isIn(["leave", "block"]),
    body("action").optional().isIn(["block_notify", "reschedule_first", "cancel_block"]),
    body("reason").optional().trim().isLength({ max: 500 }),
  ],
  generate: [
    body("doctorId").isMongoId(),
    body("startDate").matches(/^\d{4}-\d{2}-\d{2}$/),
    body("endDate").matches(/^\d{4}-\d{2}-\d{2}$/),
    body("serviceId").optional().isMongoId(),
    body("durationMinutes").optional().isInt({ min: 5, max: 240 }).toInt(),
  ],
  search: [
    query("clinicId").optional().isMongoId(),
    query("specializationId").optional().isMongoId(),
    query("serviceId").optional().isMongoId(),
    query("consultationType").optional().isIn(["in_person", "online"]),
  ],
};
