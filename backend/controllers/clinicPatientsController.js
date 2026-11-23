// CA-7: patients of the clinic admin's own clinic (screen C6). A patient belongs to the clinic once
// they have booked there or reception registered them there. Lists mask contact details (UI rules
// §9); the detail shows them in full. Deactivate / reactivate reuse PATCH /patients/:id/active.
// Contact changes (mobile, email) go through reception's verified recovery flow, not this screen.
const { body, param, query } = require("express-validator");
const { Appointment, Clinic, Payment, SupportTicket, User } = require("../models");
const { APP_TIMEZONE } = require("../services/auditService");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const { writeAudit } = require("../services/auditService");

const ACTIVE = ["pending", "confirmed", "arrived", "in_progress"];
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const maskPhone = (v) => (v ? `•••• ${v.slice(-4)}` : null);
const maskEmail = (v) => {
  if (!v) return null;
  const [name, domain] = v.split("@");
  return `${name.slice(0, 1)}•••@${domain}`;
};
const maskNic = (v) => (v ? `•••••${v.slice(-4)}` : null);

const timezoneOf = async (clinicId) => (await Clinic.findById(clinicId).select("timezone").lean())?.timezone || APP_TIMEZONE;

const linkedIds = async (clinicId) => [...new Set([
  ...(await Appointment.distinct("patientId", { clinicId })).map(String),
  ...(await User.distinct("_id", { role: "patient", clinicIds: clinicId })).map(String),
])];

const isLinked = async (clinicId, patient) =>
  patient.clinicIds?.some((id) => String(id) === String(clinicId)) || Boolean(await Appointment.exists({ patientId: patient._id, clinicId }));

const statsFor = async (clinicId, ids) => {
  const now = new Date();
  const rows = await Appointment.aggregate([
    { $match: { clinicId, patientId: { $in: ids } } },
    { $group: {
      _id: "$patientId",
      visits: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
      missed: { $sum: { $cond: [{ $eq: ["$status", "no_show"] }, 1, 0] } },
      lastVisit: { $max: { $cond: [{ $in: ["$status", ["completed", "arrived", "in_progress"]] }, "$startsAt", null] } },
      nextVisit: { $min: { $cond: [{ $and: [{ $gt: ["$startsAt", now] }, { $in: ["$status", ACTIVE] }] }, "$startsAt", null] } },
    } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r]));
};

exports.list = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const ids = await linkedIds(req.clinicId);
  const filter = { role: "patient", _id: { $in: ids }, deletedAt: null };
  if (req.query.status === "active") filter.isActive = true;
  if (req.query.status === "inactive") filter.isActive = false;
  if (req.query.search?.trim()) {
    const term = req.query.search.trim();
    const regex = { $regex: escapeRegex(term), $options: "i" };
    const compact = term.replace(/[\s()-]/g, "");
    filter.$or = [{ name: regex }, { patientId: regex }, { email: regex }, { nic: { $regex: escapeRegex(term.toUpperCase()) } }, { mobile: { $regex: escapeRegex(compact) } }];
  }
  const sort = req.query.sortBy === "createdAt" ? { createdAt: req.query.sortOrder === "asc" ? 1 : -1 } : { name: req.query.sortOrder === "desc" ? -1 : 1 };
  const [patients, total, active] = await Promise.all([
    User.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).select("name email mobile nic patientId isActive isProfileComplete createdAt").lean(),
    User.countDocuments(filter),
    User.countDocuments({ role: "patient", _id: { $in: ids }, isActive: true }),
  ]);
  const stats = await statsFor(req.clinicId, patients.map((p) => p._id));
  return response(res, 200, "Patients", {
    items: patients.map((p) => {
      const s = stats.get(String(p._id)) || {};
      return {
        id: p._id,
        name: p.name,
        patientId: p.patientId ?? null,
        mobile: maskPhone(p.mobile),
        email: maskEmail(p.email),
        isActive: p.isActive,
        isProfileComplete: Boolean(p.isProfileComplete),
        visits: s.visits || 0,
        missed: s.missed || 0,
        lastVisit: s.lastVisit || null,
        nextVisit: s.nextVisit || null,
        createdAt: p.createdAt,
      };
    }),
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
    counts: { all: ids.length, active, inactive: ids.length - active },
    timezone: await timezoneOf(req.clinicId),
  });
});

exports.detail = asyncHandler(async (req, res) => {
  const patient = await User.findOne({ _id: req.params.id, role: "patient" })
    .select("name email mobile nic dateOfBirth patientId isActive isProfileComplete notificationPreferences clinicIds createdAt lastLoginAt")
    .lean();
  if (!patient || !(await isLinked(req.clinicId, patient))) throw new AppError("Patient not found at this clinic", 404);
  const [appointments, tickets, stats] = await Promise.all([
    Appointment.find({ clinicId: req.clinicId, patientId: patient._id })
      .sort({ startsAt: -1 })
      .limit(50)
      .select("startsAt status consultationType bookingSource cancellationReason doctorId serviceId")
      .populate({ path: "doctorId", select: "userId", populate: { path: "userId", select: "name" } })
      .populate("serviceId", "name")
      .lean(),
    SupportTicket.find({ clinicId: req.clinicId, createdBy: patient._id }).sort({ createdAt: -1 }).limit(20).select("subject status createdAt updatedAt").lean(),
    statsFor(req.clinicId, [patient._id]),
  ]);
  const payments = await Payment.find({ appointmentId: { $in: appointments.map((a) => a._id) } }).sort({ createdAt: -1 }).select("appointmentId amount currency method status paidAt createdAt").lean();
  const s = stats.get(String(patient._id)) || {};
  await writeAudit(req, { action: "patient.record.viewed", entity: "User", entityId: patient._id, clinicId: req.clinicId });
  return response(res, 200, "Patient", {
    id: patient._id,
    name: patient.name,
    patientId: patient.patientId ?? null,
    mobile: patient.mobile ?? null,
    email: patient.email ?? null,
    nic: patient.nic ?? null,
    nicMasked: maskNic(patient.nic),
    dateOfBirth: patient.dateOfBirth ?? null,
    isActive: patient.isActive,
    isProfileComplete: Boolean(patient.isProfileComplete),
    notificationPreferences: { email: patient.notificationPreferences?.email !== false, sms: patient.notificationPreferences?.sms !== false, inApp: patient.notificationPreferences?.inApp !== false },
    createdAt: patient.createdAt,
    lastLoginAt: patient.lastLoginAt ?? null,
    timezone: await timezoneOf(req.clinicId),
    stats: { visits: s.visits || 0, missed: s.missed || 0, lastVisit: s.lastVisit || null, nextVisit: s.nextVisit || null, total: appointments.length },
    appointments: appointments.map((a) => ({
      id: a._id,
      startsAt: a.startsAt,
      status: a.status,
      consultationType: a.consultationType,
      bookingSource: a.bookingSource,
      doctor: a.doctorId?.userId ? { name: a.doctorId.userId.name } : null,
      service: a.serviceId ? { name: a.serviceId.name } : null,
      cancellationReason: a.cancellationReason ?? null,
    })),
    requests: tickets.map((t) => ({ id: t._id, subject: t.subject, status: t.status, createdAt: t.createdAt, updatedAt: t.updatedAt })),
    payments: payments.map((p) => ({ id: p._id, appointmentId: p.appointmentId, amount: p.amount, currency: p.currency, method: p.method, status: p.status, paidAt: p.paidAt ?? null, createdAt: p.createdAt })),
  });
});

exports.update = asyncHandler(async (req, res) => {
  const patient = await User.findOne({ _id: req.params.id, role: "patient" });
  if (!patient || !(await isLinked(req.clinicId, patient))) throw new AppError("Patient not found at this clinic", 404);
  const before = { name: patient.name, dateOfBirth: patient.dateOfBirth, notificationPreferences: patient.notificationPreferences };
  if (req.body.name !== undefined) patient.name = req.body.name.trim();
  if (req.body.dateOfBirth !== undefined) patient.dateOfBirth = req.body.dateOfBirth;
  if (req.body.notificationPreferences) {
    patient.notificationPreferences = { ...(patient.notificationPreferences?.toObject?.() ?? patient.notificationPreferences ?? {}), ...req.body.notificationPreferences };
  }
  await patient.save();
  await writeAudit(req, {
    action: "patient.updated",
    entity: "User",
    entityId: patient._id,
    clinicId: req.clinicId,
    before,
    after: { name: patient.name, dateOfBirth: patient.dateOfBirth, notificationPreferences: patient.notificationPreferences },
  });
  return response(res, 200, "Patient saved", { id: patient._id });
});

exports.validators = {
  list: [
    query("search").optional().isString().isLength({ max: 100 }),
    query("status").optional().isIn(["all", "active", "inactive"]),
    query("sortBy").optional().isIn(["name", "createdAt"]),
    query("sortOrder").optional().isIn(["asc", "desc"]),
    query("page").optional().isInt({ min: 1 }),
    query("limit").optional().isInt({ min: 1, max: 100 }),
  ],
  id: [param("id").isMongoId()],
  update: [
    param("id").isMongoId(),
    body("name").optional().isString().trim().isLength({ min: 2, max: 120 }).withMessage("Enter the patient's full name"),
    body("dateOfBirth").optional().isISO8601().withMessage("Enter a real date of birth").toDate()
      .custom((d) => d < new Date() && d > new Date("1900-01-01")).withMessage("Enter a real date of birth"),
    body("notificationPreferences").optional().isObject(),
    body("notificationPreferences.email").optional().isBoolean().toBoolean(),
    body("notificationPreferences.sms").optional().isBoolean().toBoolean(),
    body("notificationPreferences.inApp").optional().isBoolean().toBoolean(),
    body(["email", "mobile", "nic", "patientId", "role", "isActive"]).not().exists().withMessage("Change contact details through reception's verified update"),
  ],
};
