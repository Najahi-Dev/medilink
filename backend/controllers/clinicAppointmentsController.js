// CA-6: appointments at the clinic admin's own clinic (screen C10): a filtered, paged list (with a
// Cancellations view), one appointment's full story, open slots for rescheduling, and CSV export.
// Changing an appointment reuses the shared routes: POST /appointments/:id/status, /cancel and
// /reschedule (all scoped to the clinic and audited).
const mongoose = require("mongoose");
const { query, param } = require("express-validator");
const { Appointment, Clinic, Doctor, Payment, Service, TimeSlot, User } = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const { APP_TIMEZONE } = require("../services/auditService");
const { clinicToday, toDateWithMinutes } = require("../utils/schedule");
const { csvCell } = require("./auditController");

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const STATUSES = ["pending", "confirmed", "arrived", "in_progress", "completed", "cancelled", "no_show", "rescheduled"];
const SOURCES = ["online", "reception", "phone", "walk_in"];
// Payment state of an appointment, from its payments: "paid" once a payment succeeded, "refunded" when
// the latest settled payment was refunded, otherwise "unpaid" (no payment, or only pending / failed).
const PAYMENTS = ["paid", "unpaid", "refunded"];

/** Map of appointment id -> { status, amount, currency, method, paidAt } for appointments with a settled payment. */
const paymentStates = async (appointmentIds) => {
  if (!appointmentIds.length) return new Map();
  const rows = await Payment.aggregate([
    { $match: { appointmentId: { $in: appointmentIds }, status: { $in: ["paid", "refunded"] } } },
    { $sort: { updatedAt: -1, createdAt: -1 } },
    { $group: { _id: "$appointmentId", status: { $first: "$status" }, amount: { $first: "$amount" }, currency: { $first: "$currency" }, method: { $first: "$method" }, paidAt: { $first: "$paidAt" } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), { status: r.status, amount: r.amount, currency: r.currency, method: r.method, paidAt: r.paidAt ?? null }]));
};
const paymentOf = (states, id) => states.get(String(id)) ?? { status: "unpaid", amount: null, currency: null, method: null, paidAt: null };
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const dayKey = (d) => new Date(d).toISOString().slice(0, 10);
const addDays = (key, n) => {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return dayKey(d);
};
const maskPhone = (value) => (value ? `•••• ${value.slice(-4)}` : null);

/** Clinic-local date range (default: today and the next 6 days; cancellations: the last 30 days). */
const rangeOf = (q, timezone) => {
  const today = dayKey(clinicToday(timezone));
  const cancellations = q.view === "cancellations";
  const from = DAY.test(q.from || "") ? q.from : cancellations ? addDays(today, -30) : today;
  const to = DAY.test(q.to || "") ? q.to : cancellations ? addDays(today, 30) : addDays(today, 6);
  if (to < from) throw new AppError("The end date must be on or after the start date", 422, "INVALID_RANGE");
  if ((new Date(to) - new Date(from)) / 86_400_000 > 366) throw new AppError("Choose a range of a year or less", 422, "INVALID_RANGE");
  return {
    from,
    to,
    today,
    start: toDateWithMinutes(new Date(`${from}T00:00:00Z`), 0, timezone),
    end: toDateWithMinutes(new Date(`${addDays(to, 1)}T00:00:00Z`), 0, timezone),
  };
};

const buildFilter = async (req, timezone) => {
  const q = req.query;
  const range = rangeOf(q, timezone);
  const filter = { clinicId: req.clinicId, startsAt: { $gte: range.start, $lt: range.end } };
  if (q.view === "cancellations") filter.status = { $in: ["cancelled", "no_show"] };
  else if (q.status === "active") filter.status = { $in: ["pending", "confirmed", "arrived", "in_progress"] };
  else if (STATUSES.includes(q.status)) filter.status = q.status;
  else filter.status = { $ne: "rescheduled" };
  if (q.doctorId) filter.doctorId = new mongoose.Types.ObjectId(q.doctorId);
  if (q.serviceId) filter.serviceId = new mongoose.Types.ObjectId(q.serviceId);
  if (SOURCES.includes(q.source)) filter.bookingSource = q.source;
  if (["in_person", "online"].includes(q.type)) filter.consultationType = q.type;
  if (q.requestedBy && ["patient", "doctor", "clinic"].includes(q.requestedBy)) filter.cancellationRequestedBy = q.requestedBy;
  if (q.search?.trim()) {
    const term = q.search.trim();
    const regex = { $regex: escapeRegex(term), $options: "i" };
    const patients = await User.find({ role: "patient", $or: [{ name: regex }, { patientId: regex }, { mobile: regex }] }).select("_id").limit(500).lean();
    filter.$or = [{ patientId: { $in: patients.map((p) => p._id) } }, { bookingReference: regex }];
  }
  if (PAYMENTS.includes(q.payment)) {
    // Candidates ignore the status filter so the per-status counts stay right; Mongo intersects them.
    const rest = { ...filter };
    delete rest.status;
    const ids = await Appointment.find(rest).distinct("_id");
    const states = await paymentStates(ids);
    filter._id = { $in: ids.filter((id) => paymentOf(states, id).status === q.payment) };
  }
  return { filter, range };
};

const populate = (q) => q
  .populate("patientId", "name patientId mobile email")
  .populate({ path: "doctorId", select: "userId", populate: { path: "userId", select: "name" } })
  .populate("serviceId", "name price");

const present = (a, { fullContact = false, payment } = {}) => ({
  id: a._id,
  bookingReference: a.bookingReference ?? null,
  startsAt: a.startsAt,
  endsAt: a.endsAt ?? null,
  status: a.status,
  consultationType: a.consultationType,
  bookingSource: a.bookingSource,
  checkedInAt: a.checkedInAt ?? null,
  reason: a.reason ?? null,
  patient: a.patientId
    ? {
        id: a.patientId._id,
        name: a.patientId.name,
        patientId: a.patientId.patientId ?? null,
        mobile: fullContact ? a.patientId.mobile ?? null : maskPhone(a.patientId.mobile),
        ...(fullContact && { email: a.patientId.email ?? null }),
      }
    : null,
  doctor: a.doctorId ? { id: a.doctorId._id, name: a.doctorId.userId?.name ?? "Doctor" } : null,
  service: a.serviceId ? { id: a.serviceId._id, name: a.serviceId.name, price: a.serviceId.price ?? 0 } : null,
  cancellation: ["cancelled", "no_show"].includes(a.status)
    ? { reason: a.cancellationReason ?? null, requestedBy: a.cancellationRequestedBy ?? null }
    : null,
  ...(payment && { payment }),
  createdAt: a.createdAt,
});

const clinicOf = async (req) => {
  const clinic = await Clinic.findById(req.clinicId).select("timezone").lean();
  if (!clinic) throw new AppError("Clinic not found", 404);
  return { clinic, timezone: clinic.timezone || APP_TIMEZONE };
};

exports.list = asyncHandler(async (req, res) => {
  const { timezone } = await clinicOf(req);
  const { filter, range } = await buildFilter(req, timezone);
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const order = req.query.sortOrder === "desc" ? -1 : 1;
  const statusFilter = { ...filter };
  delete statusFilter.status;

  const [items, total, byStatus, doctors, services] = await Promise.all([
    populate(Appointment.find(filter).sort({ startsAt: order, _id: 1 }).skip((page - 1) * limit).limit(limit)).lean(),
    Appointment.countDocuments(filter),
    Appointment.aggregate([{ $match: statusFilter }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
    Doctor.find({ clinicId: req.clinicId }).populate("userId", "name").select("userId isActive").lean(),
    Service.find({ clinicId: req.clinicId }).select("name isActive").sort({ name: 1 }).lean(),
  ]);
  const states = await paymentStates(items.map((a) => a._id));
  const presented = items.map((a) => present(a, { payment: paymentOf(states, a._id) }));
  // Reception sees unpaid active appointments first so payment can be collected before the doctor visit.
  if (req.user.role === "receptionist" && req.query.view !== "cancellations" && !req.query.payment) {
    const activeSet = new Set(["pending", "confirmed", "arrived", "in_progress"]);
    const rank = (row) => (activeSet.has(row.status) && (row.service?.price ?? 0) > 0 && row.payment?.status === "unpaid" ? 0 : 1);
    presented.sort((a, b) => rank(a) - rank(b) || (new Date(a.startsAt) - new Date(b.startsAt)) * order);
  }
  return response(res, 200, "Appointments", {
    items: presented,
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
    range: { from: range.from, to: range.to, today: range.today, timezone },
    counts: Object.fromEntries(byStatus.map((s) => [s._id, s.count])),
    filters: {
      doctors: doctors.filter((d) => d.userId).map((d) => ({ id: d._id, name: d.userId.name, isActive: d.isActive })).sort((a, b) => a.name.localeCompare(b.name)),
      services: services.map((s) => ({ id: s._id, name: s.name, isActive: s.isActive })),
    },
  });
});

exports.detail = asyncHandler(async (req, res) => {
  const appointment = await populate(Appointment.findOne({ _id: req.params.id, clinicId: req.clinicId })).populate("bookedBy", "name role").lean();
  if (!appointment) throw new AppError("Appointment not found", 404);
  const actorIds = [...new Set((appointment.statusHistory || []).map((h) => String(h.by)).filter((id) => id && id !== "undefined"))];
  const [actors, payments] = await Promise.all([
    User.find({ _id: { $in: actorIds } }).select("name role").lean(),
    Payment.find({ appointmentId: appointment._id }).sort({ createdAt: -1 }).select("amount currency method status paidAt createdAt").lean(),
  ]);
  const actorById = new Map(actors.map((u) => [String(u._id), u]));
  return response(res, 200, "Appointment", {
    ...present(appointment, { fullContact: true }),
    rescheduleReason: appointment.rescheduleReason ?? null,
    bookedBy: appointment.bookedBy ? { name: appointment.bookedBy.name, role: appointment.bookedBy.role } : null,
    history: (appointment.statusHistory || []).map((h) => {
      const actor = actorById.get(String(h.by));
      return { status: h.status, at: h.at, note: h.note ?? null, by: actor ? { name: actor.name, role: actor.role } : null };
    }),
    payments: payments.map((p) => ({ id: p._id, amount: p.amount, currency: p.currency, method: p.method, status: p.status, paidAt: p.paidAt ?? null, createdAt: p.createdAt })),
  });
});

/** Open slots for one of this clinic's doctors on a clinic-local day (for rescheduling). */
exports.openSlots = asyncHandler(async (req, res) => {
  const { timezone } = await clinicOf(req);
  const doctor = await Doctor.findOne({ _id: req.query.doctorId, clinicId: req.clinicId, isActive: true }).select("_id").lean();
  if (!doctor) throw new AppError("Doctor not found at this clinic", 404);
  const start = toDateWithMinutes(new Date(`${req.query.date}T00:00:00Z`), 0, timezone);
  const end = toDateWithMinutes(new Date(`${addDays(req.query.date, 1)}T00:00:00Z`), 0, timezone);
  const slots = await TimeSlot.find({ doctorId: doctor._id, status: "available", startsAt: { $gte: start > new Date() ? start : new Date(), $lt: end } })
    .sort({ startsAt: 1 })
    .select("startsAt endsAt")
    .lean();
  return response(res, 200, "Open slots", { date: req.query.date, timezone, slots: slots.map((s) => ({ id: s._id, startsAt: s.startsAt, endsAt: s.endsAt })) });
});

const STATUS_LABEL = { pending: "Waiting to confirm", confirmed: "Confirmed", arrived: "Arrived", in_progress: "In consultation", completed: "Completed", cancelled: "Cancelled", no_show: "No-show", rescheduled: "Rescheduled" };

const PAYMENT_LABEL = { paid: "Paid", unpaid: "Not paid", refunded: "Refunded" };

exports.exportCsv = asyncHandler(async (req, res) => {
  const { timezone } = await clinicOf(req);
  const { filter, range } = await buildFilter(req, timezone);
  const items = await populate(Appointment.find(filter).sort({ startsAt: 1 }).limit(10_000)).lean();
  const states = await paymentStates(items.map((a) => a._id));
  const local = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const header = ["Date and time (clinic time)", "Reference", "Patient", "Patient ID", "Doctor", "Service", "Visit type", "Booked via", "Status", "Payment", "Cancellation reason", "Cancelled by"];
  const lines = [header, ...items.map((a) => {
    const p = present(a);
    return [
      local.format(new Date(a.startsAt)).replace(",", ""),
      p.bookingReference ?? "",
      p.patient?.name ?? "",
      p.patient?.patientId ?? "",
      p.doctor?.name ?? "",
      p.service?.name ?? "",
      p.consultationType === "online" ? "Video" : "In person",
      p.bookingSource,
      STATUS_LABEL[p.status] ?? p.status,
      PAYMENT_LABEL[paymentOf(states, a._id).status],
      p.cancellation?.reason ?? "",
      p.cancellation?.requestedBy ?? "",
    ];
  })].map((cells) => cells.map(csvCell).join(","));
  res.setHeader("content-type", "text/csv; charset=utf-8");
  res.setHeader("content-disposition", `attachment; filename="medilink-appointments-${range.from}-to-${range.to}.csv"`);
  return res.status(200).send(lines.join("\r\n"));
});

const listQuery = [
  query("from").optional().matches(DAY),
  query("to").optional().matches(DAY),
  query("view").optional().isIn(["all", "cancellations"]),
  query("status").optional().isIn(["active", ...STATUSES]),
  query("source").optional().isIn(SOURCES),
  query("payment").optional().isIn(PAYMENTS),
  query("type").optional().isIn(["in_person", "online"]),
  query("requestedBy").optional().isIn(["patient", "doctor", "clinic"]),
  query("doctorId").optional().isMongoId(),
  query("serviceId").optional().isMongoId(),
  query("search").optional().isString().isLength({ max: 100 }),
  query("page").optional().isInt({ min: 1 }),
  query("limit").optional().isInt({ min: 1, max: 100 }),
  query("sortOrder").optional().isIn(["asc", "desc"]),
];

exports.validators = {
  list: listQuery,
  id: [param("id").isMongoId()],
  slots: [query("doctorId").isMongoId(), query("date").matches(DAY)],
};
