// CA-1: the clinic admin's own clinic details, opening hours and closures (screen C8). The name and
// code stay with the super admin. Changing hours or adding a closure never silently strands a
// patient: booked appointments that no longer fit are listed (409) until the admin chooses to keep
// them or cancel them (patients are told). Open, unbooked slots that no longer fit are removed, and
// slots are regenerated afterwards. Every change is audited.
const { body, param } = require("express-validator");
const { Appointment, Clinic, Doctor, TimeSlot } = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const { writeAudit, APP_TIMEZONE } = require("../services/auditService");
const { cancelAppointment } = require("../services/bookingService");
const { ensureRollingSlotsForDoctor } = require("../services/slotService");
const { clinicToday, parseTime, toDateWithMinutes } = require("../utils/schedule");

const ACTIVE = ["pending", "confirmed"];
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const timezoneOf = (clinic) => clinic.timezone || APP_TIMEZONE;
const dayKey = (date) => new Date(date).toISOString().slice(0, 10);

/** Calendar day, weekday and minutes after midnight of `date` in `timezone`. */
const localParts = (date, timezone) => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(date)).filter((p) => p.type !== "literal").map((p) => [p.type, p.value]));
  const day = `${parts.year}-${parts.month}-${parts.day}`;
  return { day, dayOfWeek: new Date(`${day}T00:00:00Z`).getUTCDay(), minutes: Number(parts.hour) * 60 + Number(parts.minute) };
};

/** Does [start, end) fall inside the weekly hours? Days without a row count as open (as in slot generation). */
const fitsHours = (hours, startsAt, endsAt, timezone) => {
  const start = localParts(startsAt, timezone);
  const row = hours.find((h) => Number(h.dayOfWeek) === start.dayOfWeek);
  if (!row) return !hours.length;
  if (row.isClosed) return false;
  let endMinutes = start.minutes + 1;
  if (endsAt) {
    const end = localParts(endsAt, timezone);
    endMinutes = end.day === start.day ? end.minutes : 24 * 60;
  }
  return start.minutes >= parseTime(row.open) && endMinutes <= parseTime(row.close);
};

const describe = (appointments) => appointments.slice(0, 50).map((a) => ({
  id: a._id,
  startsAt: a.startsAt,
  status: a.status,
  patient: a.patientId ? { name: a.patientId.name } : null,
  doctor: a.doctorId?.userId ? { name: a.doctorId.userId.name } : null,
}));

const futureActive = (clinicId) => Appointment.find({ clinicId, startsAt: { $gt: new Date() }, status: { $in: ACTIVE } })
  .sort({ startsAt: 1 })
  .select("startsAt endsAt status patientId doctorId")
  .populate("patientId", "name")
  .populate({ path: "doctorId", select: "userId", populate: { path: "userId", select: "name" } })
  .lean();

/** Keep or cancel the affected appointments. Returns how many were cancelled. */
const resolveAffected = async (req, affected, reason) => {
  if (req.body.strategy !== "cancel") return 0;
  for (const appointment of affected) {
    await cancelAppointment({ appointmentId: appointment._id, actor: req.user, reason, clinicId: req.clinicId, enforcePolicy: false });
  }
  return affected.length;
};

const regenerateSlots = async (clinicId) => {
  const clinic = await Clinic.findById(clinicId).lean();
  const doctors = await Doctor.find({ clinicId, isActive: true }).lean();
  for (const doctor of doctors) {
    try {
      await ensureRollingSlotsForDoctor(doctor, clinic);
    } catch (error) {
      console.error(`[clinic] slot regeneration failed for doctor ${doctor._id}:`, error?.message || error);
    }
  }
};

const conflict = (res, message, affected) => response(res, 409, message, { affectedCount: affected.length, affected: describe(affected) });

const loadClinic = async (req) => {
  const clinic = await Clinic.findById(req.clinicId);
  if (!clinic) throw new AppError("Clinic not found", 404);
  return clinic;
};

exports.updateDetails = asyncHandler(async (req, res) => {
  const clinic = await loadClinic(req);
  const before = clinic.toObject();
  for (const key of ["address", "city", "phone", "email"]) {
    if (req.body[key] !== undefined) clinic[key] = req.body[key] || undefined;
  }
  if (req.body.location !== undefined) {
    clinic.location = req.body.location ? { lat: req.body.location.lat, lng: req.body.location.lng } : undefined;
  }
  await clinic.save();
  await writeAudit(req, { action: "clinic.details.updated", entity: "Clinic", entityId: clinic._id, before, after: clinic, clinicId: clinic._id });
  return response(res, 200, "Clinic details saved", null);
});

exports.updateHours = asyncHandler(async (req, res) => {
  const clinic = await loadClinic(req);
  const hours = req.body.openingHours.map((row) => ({
    dayOfWeek: Number(row.dayOfWeek),
    open: row.open || "08:00",
    close: row.close || "17:00",
    isClosed: Boolean(row.isClosed),
  }));
  if (new Set(hours.map((h) => h.dayOfWeek)).size !== 7) throw new AppError("Send one row for each day of the week", 422, "HOURS_INCOMPLETE");
  const bad = hours.filter((h) => !h.isClosed && parseTime(h.close) <= parseTime(h.open)).map((h) => h.dayOfWeek);
  if (bad.length) throw new AppError("Closing time must be after opening time", 422, "HOURS_INVALID", { days: bad });

  const timezone = timezoneOf(clinic);
  const affected = (await futureActive(clinic._id)).filter((a) => !fitsHours(hours, a.startsAt, a.endsAt, timezone));
  if (affected.length && !["keep", "cancel"].includes(req.body.strategy)) {
    return conflict(res, "Some booked appointments are outside the new hours", affected);
  }

  const before = { openingHours: clinic.openingHours };
  clinic.openingHours = hours;
  clinic.markModified("openingHours");
  await clinic.save();
  const cancelled = await resolveAffected(req, affected, "The clinic changed its opening hours");

  // Open slots outside the new hours can no longer be booked; then fill any newly opened time.
  const openSlots = await TimeSlot.find({ clinicId: clinic._id, startsAt: { $gt: new Date() }, status: "available" }).select("startsAt endsAt").lean();
  const outside = openSlots.filter((s) => !fitsHours(hours, s.startsAt, s.endsAt, timezone)).map((s) => s._id);
  if (outside.length) await TimeSlot.deleteMany({ _id: { $in: outside }, status: "available" });
  await regenerateSlots(clinic._id);

  await writeAudit(req, {
    action: "clinic.hours.updated",
    entity: "Clinic",
    entityId: clinic._id,
    clinicId: clinic._id,
    before,
    after: { openingHours: hours, affected: affected.length, strategy: affected.length ? req.body.strategy : undefined, cancelled },
    flagged: cancelled > 0,
  });
  return response(res, 200, "Opening hours saved", { affectedCount: affected.length, cancelled, removedSlots: outside.length });
});

exports.addClosure = asyncHandler(async (req, res) => {
  const clinic = await loadClinic(req);
  const timezone = timezoneOf(clinic);
  const today = dayKey(clinicToday(timezone));
  const { date } = req.body;
  if (date < today) throw new AppError("Choose today or a later date", 422, "CLOSURE_IN_PAST");
  if (clinic.holidays.some((d) => dayKey(d) === date)) throw new AppError("The clinic is already closed that day", 409, "ALREADY_CLOSED");

  const affected = (await futureActive(clinic._id)).filter((a) => localParts(a.startsAt, timezone).day === date);
  if (affected.length && !["keep", "cancel"].includes(req.body.strategy)) {
    return conflict(res, "Some appointments are booked on that day", affected);
  }
  const reason = (req.body.reason || "").trim();
  clinic.holidays.push(new Date(`${date}T00:00:00.000Z`));
  clinic.holidays.sort((a, b) => a - b);
  if (reason) clinic.closureNotes.set(date, reason);
  await clinic.save();
  const cancelled = await resolveAffected(req, affected, reason ? `The clinic is closed: ${reason}` : "The clinic is closed that day");

  const start = toDateWithMinutes(new Date(`${date}T00:00:00Z`), 0, timezone);
  const end = toDateWithMinutes(new Date(new Date(`${date}T00:00:00Z`).getTime() + 86_400_000), 0, timezone);
  const removed = await TimeSlot.deleteMany({ clinicId: clinic._id, startsAt: { $gte: start, $lt: end }, status: "available" });

  await writeAudit(req, {
    action: "clinic.closure.added",
    entity: "Clinic",
    entityId: clinic._id,
    clinicId: clinic._id,
    after: { date, reason: reason || undefined, affected: affected.length, strategy: affected.length ? req.body.strategy : undefined, cancelled },
    flagged: cancelled > 0,
  });
  return response(res, 201, "Closure added", { date, affectedCount: affected.length, cancelled, removedSlots: removed.deletedCount });
});

exports.removeClosure = asyncHandler(async (req, res) => {
  const clinic = await loadClinic(req);
  const { date } = req.params;
  const count = clinic.holidays.length;
  clinic.holidays = clinic.holidays.filter((d) => dayKey(d) !== date);
  if (clinic.holidays.length === count) throw new AppError("That day isn't a closure", 404, "CLOSURE_NOT_FOUND");
  const reason = clinic.closureNotes.get(date);
  clinic.closureNotes.delete(date);
  await clinic.save();
  await regenerateSlots(clinic._id);
  await writeAudit(req, { action: "clinic.closure.removed", entity: "Clinic", entityId: clinic._id, clinicId: clinic._id, before: { date, reason } });
  return response(res, 200, "Closure removed. The clinic opens as usual that day.", { date });
});

const strategy = body("strategy").optional().isIn(["keep", "cancel"]);
exports.validators = {
  details: [
    body(["name", "code", "timezone"]).not().exists().withMessage("Only a super admin can change the clinic name, code or time zone"),
    body("address").optional({ values: "null" }).isString().trim().isLength({ max: 300 }),
    body("city").optional({ values: "null" }).isString().trim().isLength({ max: 100 }),
    body("phone").optional({ values: "falsy" }).trim().matches(/^\+?[0-9\s()-]{7,20}$/).withMessage("Enter a phone number like +94 11 234 5678"),
    body("email").optional({ values: "falsy" }).isEmail().withMessage("Enter an email address like clinic@example.com").normalizeEmail(),
    body("location").optional({ values: "null" }).isObject(),
    body("location.lat").optional().isFloat({ min: -90, max: 90 }).toFloat(),
    body("location.lng").optional().isFloat({ min: -180, max: 180 }).toFloat(),
  ],
  hours: [
    body("openingHours").isArray({ min: 7, max: 7 }),
    body("openingHours.*.dayOfWeek").isInt({ min: 0, max: 6 }).toInt(),
    body("openingHours.*.isClosed").optional().isBoolean().toBoolean(),
    body("openingHours.*.open").optional().matches(HHMM),
    body("openingHours.*.close").optional().matches(HHMM),
    strategy,
  ],
  closure: [body("date").matches(DAY), body("reason").optional().isString().trim().isLength({ max: 120 }), strategy],
  closureDate: [param("date").matches(DAY)],
};

exports.localParts = localParts;
exports.fitsHours = fitsHours;
