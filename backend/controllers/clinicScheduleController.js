// CA-5: doctor schedules at the clinic admin's own clinic (screen C9), in clinic time.
//
// A doctor's weekly hours are a repeating pattern (one or more sessions per weekday). Saving a new
// pattern replaces the old one; sessions must sit inside the clinic's opening hours. Booked
// appointments that no longer fit are listed (409) until the admin keeps or cancels them. Time off
// (leave or a block) uses the shared applyTimeOff rules, with dates and times read in clinic time.
const { body, param, query } = require("express-validator");
const { Appointment, Clinic, Doctor, DoctorAvailability, TimeSlot } = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const { writeAudit, APP_TIMEZONE } = require("../services/auditService");
const { cancelAppointment } = require("../services/bookingService");
const { applyTimeOff } = require("../services/scheduleService");
const { ensureRollingSlotsForDoctor } = require("../services/slotService");
const { clinicToday, overlaps, parseTime, toDateWithMinutes } = require("../utils/schedule");
const { localParts } = require("./clinicHoursController");

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const BOOKED = ["pending", "confirmed", "arrived", "in_progress"];
const timezoneOf = (clinic) => clinic.timezone || APP_TIMEZONE;
const dayKey = (date) => new Date(date).toISOString().slice(0, 10);
const addDays = (key, n) => {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return dayKey(d);
};
const startOfLocalDay = (key, timezone) => toDateWithMinutes(new Date(`${key}T00:00:00Z`), 0, timezone);
const hhmm = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** Monday of the week containing `key` (calendar arithmetic, no time zone involved). */
const mondayOf = (key) => {
  const dow = new Date(`${key}T00:00:00Z`).getUTCDay();
  return addDays(key, dow === 0 ? -6 : 1 - dow);
};

const clinicHoursFor = (clinic, dayOfWeek) => {
  const row = (clinic.openingHours || []).find((h) => Number(h.dayOfWeek) === dayOfWeek);
  if (!row) return clinic.openingHours?.length ? null : { open: "00:00", close: "23:59" };
  return row.isClosed ? null : { open: row.open, close: row.close };
};

const ruleApplies = (rule, key) => {
  const day = new Date(`${key}T00:00:00Z`);
  if (rule.effectiveFrom && day < new Date(dayKey(rule.effectiveFrom))) return false;
  if (rule.effectiveTo && day > new Date(rule.effectiveTo)) return false;
  return true;
};

/** Does an appointment fit one of the doctor's sessions that day? */
const fitsSessions = (sessions, startsAt, endsAt, timezone) => {
  const start = localParts(startsAt, timezone);
  const end = endsAt ? localParts(endsAt, timezone) : { day: start.day, minutes: start.minutes + 1 };
  const endMinutes = end.day === start.day ? end.minutes : 24 * 60;
  return sessions.some((s) => s.dayOfWeek === start.dayOfWeek && start.minutes >= parseTime(s.startTime) && endMinutes <= parseTime(s.endTime));
};

const doctorName = (doctor) => doctor.userId?.name ?? "Doctor";

// ---------------------------------------------------------------------------------------------

exports.week = asyncHandler(async (req, res) => {
  const clinic = await Clinic.findById(req.clinicId).lean();
  if (!clinic) throw new AppError("Clinic not found", 404);
  const timezone = timezoneOf(clinic);
  const today = dayKey(clinicToday(timezone));
  const start = mondayOf(req.query.week && DAY.test(req.query.week) ? req.query.week : today);
  const keys = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const from = startOfLocalDay(keys[0], timezone);
  const to = startOfLocalDay(addDays(keys[6], 1), timezone);
  const closures = new Set((clinic.holidays || []).map(dayKey));
  const notes = clinic.closureNotes || {};

  const doctors = await Doctor.find({ clinicId: clinic._id, isActive: true }).populate("userId", "name").lean();
  const ids = doctors.map((d) => d._id);
  const [rules, timeOff, appointments] = await Promise.all([
    DoctorAvailability.find({ doctorId: { $in: ids }, type: "weekly", isActive: true }).sort({ startTime: 1 }).lean(),
    DoctorAvailability.find({ doctorId: { $in: ids }, type: { $in: ["leave", "block"] }, isActive: true, startAt: { $lt: to }, endAt: { $gt: from } }).sort({ startAt: 1 }).lean(),
    Appointment.find({ doctorId: { $in: ids }, startsAt: { $gte: from, $lt: to }, status: { $in: BOOKED } })
      .select("doctorId startsAt endsAt status patientId")
      .populate("patientId", "name")
      .lean(),
  ]);

  const days = keys.map((date) => {
    const dayOfWeek = new Date(`${date}T00:00:00Z`).getUTCDay();
    const closed = closures.has(date);
    return { date, dayOfWeek, clinicHours: closed ? null : clinicHoursFor(clinic, dayOfWeek), closure: closed ? { reason: notes[date] ?? null } : null, isPast: date < today };
  });

  const result = doctors.map((doctor) => {
    const mine = rules.filter((r) => String(r.doctorId) === String(doctor._id));
    const recurring = mine.filter((r) => !r.effectiveFrom && !r.effectiveTo).map((r) => ({ dayOfWeek: r.dayOfWeek, startTime: r.startTime, endTime: r.endTime }));
    const off = timeOff.filter((t) => String(t.doctorId) === String(doctor._id));
    const booked = appointments.filter((a) => String(a.doctorId) === String(doctor._id));
    let conflictCount = 0;
    const perDay = days.map((day) => {
      const sessions = mine
        .filter((r) => r.dayOfWeek === day.dayOfWeek && ruleApplies(r, day.date))
        .map((r) => ({
          startTime: r.startTime,
          endTime: r.endTime,
          outsideClinicHours: !day.clinicHours || parseTime(r.startTime) < parseTime(day.clinicHours.open) || parseTime(r.endTime) > parseTime(day.clinicHours.close),
        }));
      const dayStart = startOfLocalDay(day.date, timezone);
      const dayEnd = startOfLocalDay(addDays(day.date, 1), timezone);
      const offToday = off
        .filter((t) => overlaps(new Date(t.startAt).getTime(), new Date(t.endAt).getTime(), dayStart.getTime(), dayEnd.getTime()))
        .map((t) => ({ id: t._id, type: t.type, startAt: t.startAt, endAt: t.endAt, reason: t.reason ?? null, allDay: new Date(t.startAt) <= dayStart && new Date(t.endAt) >= dayEnd }));
      const bookedToday = booked.filter((a) => localParts(a.startsAt, timezone).day === day.date);
      const dayRules = sessions.map((s) => ({ ...s, dayOfWeek: day.dayOfWeek }));
      const conflicts = [];
      for (const a of bookedToday) {
        const who = { appointmentId: a._id, startsAt: a.startsAt, patient: a.patientId?.name ?? "Patient" };
        if (day.closure || !day.clinicHours) conflicts.push({ type: "clinic_closed", ...who });
        else if (off.some((t) => overlaps(new Date(a.startsAt).getTime(), new Date(a.endsAt || a.startsAt).getTime() + 1, new Date(t.startAt).getTime(), new Date(t.endAt).getTime()))) conflicts.push({ type: "time_off", ...who });
        else if (!fitsSessions(dayRules, a.startsAt, a.endsAt, timezone)) conflicts.push({ type: "outside_hours", ...who });
      }
      conflictCount += conflicts.length + sessions.filter((s) => s.outsideClinicHours && !day.closure && day.clinicHours).length;
      return { date: day.date, sessions, timeOff: offToday, booked: bookedToday.length, conflicts };
    });
    return {
      id: doctor._id,
      name: doctorName(doctor),
      slotMinutes: doctor.consultationDurationMinutes || 30,
      recurring,
      days: perDay,
      conflictCount,
    };
  }).sort((a, b) => a.name.localeCompare(b.name));

  return response(res, 200, "Week schedule", {
    timezone,
    today,
    week: { start: keys[0], end: keys[6], previous: addDays(start, -7), next: addDays(start, 7) },
    days,
    doctors: result,
    clinicHours: (clinic.openingHours || []).map((h) => ({ dayOfWeek: h.dayOfWeek, open: h.open, close: h.close, isClosed: Boolean(h.isClosed) })),
  });
});

const loadDoctor = async (req, id) => {
  const doctor = await Doctor.findOne({ _id: id, clinicId: req.clinicId }).populate("userId", "name");
  if (!doctor) throw new AppError("Doctor not found at this clinic", 404);
  if (!doctor.isActive) throw new AppError("Reactivate this doctor before changing their schedule", 422, "DOCTOR_INACTIVE");
  return doctor;
};

exports.saveWeekly = asyncHandler(async (req, res) => {
  const doctor = await loadDoctor(req, req.params.doctorId);
  const clinic = await Clinic.findById(req.clinicId).lean();
  const timezone = timezoneOf(clinic);
  const rules = req.body.rules.map((r) => ({ dayOfWeek: Number(r.dayOfWeek), startTime: r.startTime, endTime: r.endTime }));

  // Every session: ends after it starts, doesn't overlap another that day, sits inside clinic hours.
  const problems = [];
  for (let dow = 0; dow < 7; dow += 1) {
    const today = rules.filter((r) => r.dayOfWeek === dow).sort((a, b) => parseTime(a.startTime) - parseTime(b.startTime));
    const hours = clinicHoursFor(clinic, dow);
    today.forEach((r, i) => {
      if (parseTime(r.endTime) <= parseTime(r.startTime)) problems.push({ dayOfWeek: dow, startTime: r.startTime, message: "A session must end after it starts." });
      else if (!hours) problems.push({ dayOfWeek: dow, startTime: r.startTime, message: "The clinic is closed that day." });
      else if (parseTime(r.startTime) < parseTime(hours.open) || parseTime(r.endTime) > parseTime(hours.close)) {
        problems.push({ dayOfWeek: dow, startTime: r.startTime, message: `Keep it within clinic hours (${hours.open} to ${hours.close}).` });
      }
      if (i > 0 && parseTime(r.startTime) < parseTime(today[i - 1].endTime)) problems.push({ dayOfWeek: dow, startTime: r.startTime, message: "Sessions on the same day can't overlap." });
    });
  }
  if (problems.length) throw new AppError("Some sessions need fixing", 422, "SESSIONS_INVALID", { problems });

  const future = await Appointment.find({ doctorId: doctor._id, startsAt: { $gt: new Date() }, status: { $in: ["pending", "confirmed"] } })
    .sort({ startsAt: 1 })
    .select("startsAt endsAt status patientId")
    .populate("patientId", "name")
    .lean();
  const affected = future.filter((a) => !fitsSessions(rules, a.startsAt, a.endsAt, timezone));
  if (affected.length && !["keep", "cancel"].includes(req.body.strategy)) {
    return response(res, 409, "Some booked appointments are outside the new hours", {
      affectedCount: affected.length,
      affected: affected.slice(0, 50).map((a) => ({ id: a._id, startsAt: a.startsAt, status: a.status, patient: a.patientId ? { name: a.patientId.name } : null, doctor: { name: doctorName(doctor) } })),
    });
  }

  const before = await DoctorAvailability.find({ doctorId: doctor._id, type: "weekly", isActive: true }).select("dayOfWeek startTime endTime effectiveFrom effectiveTo").lean();
  await DoctorAvailability.updateMany({ doctorId: doctor._id, type: "weekly", isActive: true }, { $set: { isActive: false } });
  if (rules.length) await DoctorAvailability.insertMany(rules.map((r) => ({ ...r, doctorId: doctor._id, clinicId: doctor.clinicId, type: "weekly" })));

  let cancelled = 0;
  if (req.body.strategy === "cancel") {
    for (const a of affected) {
      await cancelAppointment({ appointmentId: a._id, actor: req.user, reason: "The doctor's hours changed", clinicId: req.clinicId, enforcePolicy: false });
    }
    cancelled = affected.length;
  }
  // Open slots outside the new hours go; then fill the new hours.
  const open = await TimeSlot.find({ doctorId: doctor._id, startsAt: { $gt: new Date() }, status: "available" }).select("startsAt endsAt").lean();
  const outside = open.filter((s) => !fitsSessions(rules, s.startsAt, s.endsAt, timezone)).map((s) => s._id);
  if (outside.length) await TimeSlot.deleteMany({ _id: { $in: outside }, status: "available" });
  const created = await ensureRollingSlotsForDoctor(doctor.toObject(), clinic);

  await writeAudit(req, {
    action: "schedule.weekly.replaced",
    entity: "Doctor",
    entityId: doctor._id,
    clinicId: req.clinicId,
    before: { rules: before },
    after: { rules, affected: affected.length, strategy: affected.length ? req.body.strategy : undefined, cancelled },
    flagged: cancelled > 0,
  });
  return response(res, 200, "Weekly hours saved", { sessions: rules.length, affectedCount: affected.length, cancelled, removedSlots: outside.length, newSlots: created });
});

exports.addTimeOff = asyncHandler(async (req, res) => {
  const doctor = await loadDoctor(req, req.body.doctorId);
  const clinic = await Clinic.findById(req.clinicId).lean();
  const timezone = timezoneOf(clinic);
  const { startDate, endDate, allDay } = req.body;
  if (endDate < startDate) throw new AppError("The end date must be on or after the start date", 422, "INVALID_RANGE");
  const startMinutes = allDay ? 0 : parseTime(req.body.startTime);
  const startAt = toDateWithMinutes(new Date(`${startDate}T00:00:00Z`), startMinutes, timezone);
  const endAt = allDay
    ? startOfLocalDay(addDays(endDate, 1), timezone)
    : toDateWithMinutes(new Date(`${endDate}T00:00:00Z`), parseTime(req.body.endTime), timezone);
  if (endAt <= startAt) throw new AppError("The end must be after the start", 422, "INVALID_RANGE");
  if (endAt <= new Date()) throw new AppError("Choose time off that hasn't ended yet", 422, "INVALID_RANGE");
  if (endAt - startAt > 92 * 86_400_000) throw new AppError("Add time off of 3 months or less at a time", 422, "INVALID_RANGE");

  // "cancel": cancel the clashing bookings first (patients are told), then save the time off.
  let cancelled = 0;
  let action = req.body.action;
  if (action === "block_cancel") {
    const clashing = await Appointment.find({ doctorId: doctor._id, startsAt: { $lt: endAt }, endsAt: { $gt: startAt }, status: { $in: ["pending", "confirmed", "arrived"] } }).select("_id").lean();
    for (const a of clashing) {
      await cancelAppointment({ appointmentId: a._id, actor: req.user, reason: req.body.reason ? `The doctor is unavailable: ${req.body.reason}` : "The doctor is unavailable", clinicId: req.clinicId, enforcePolicy: false });
    }
    cancelled = clashing.length;
    action = undefined;
  }
  const result = await applyTimeOff({ req, doctor, type: req.body.type, startAt, endAt, reason: req.body.reason, action });
  return response(res, 201, cancelled ? "Time off saved and the clashing appointments cancelled" : result.affectedAppointments.length ? "Time off saved and the patients told" : "Time off saved", {
    id: result.block?._id,
    startAt,
    endAt,
    cancelled,
    notified: action === "block_notify" ? result.affectedAppointments.length : 0,
  });
});

exports.removeTimeOff = asyncHandler(async (req, res) => {
  const block = await DoctorAvailability.findOne({ _id: req.params.id, clinicId: req.clinicId, type: { $in: ["leave", "block"] }, isActive: true });
  if (!block) throw new AppError("Time off not found", 404);
  block.isActive = false;
  await block.save();
  // Slots closed for this time off go, then are rebuilt from the weekly hours.
  await TimeSlot.deleteMany({ doctorId: block.doctorId, startsAt: { $lt: block.endAt, $gt: new Date() }, endsAt: { $gt: block.startAt }, status: "blocked" });
  const doctor = await Doctor.findById(block.doctorId).lean();
  if (doctor?.isActive) await ensureRollingSlotsForDoctor(doctor);
  await writeAudit(req, { action: "schedule.time_off.removed", entity: "DoctorAvailability", entityId: block._id, clinicId: req.clinicId, before: block });
  return response(res, 200, "Time off removed", { id: block._id });
});

exports.validators = {
  week: [query("week").optional().matches(DAY)],
  weekly: [
    param("doctorId").isMongoId(),
    body("rules").isArray({ max: 35 }),
    body("rules.*.dayOfWeek").isInt({ min: 0, max: 6 }).toInt(),
    body("rules.*.startTime").matches(HHMM),
    body("rules.*.endTime").matches(HHMM),
    body("strategy").optional().isIn(["keep", "cancel"]),
  ],
  timeOff: [
    body("doctorId").isMongoId(),
    body("type").isIn(["leave", "block"]),
    body("allDay").isBoolean().toBoolean(),
    body("startDate").matches(DAY),
    body("endDate").matches(DAY),
    body("startTime").if((_v, { req }) => req.body.allDay === false || req.body.allDay === "false").matches(HHMM),
    body("endTime").if((_v, { req }) => req.body.allDay === false || req.body.allDay === "false").matches(HHMM),
    body("reason").optional().isString().trim().isLength({ max: 200 }),
    body("action").optional().isIn(["block_notify", "block_cancel", "cancel_block"]),
  ],
  timeOffId: [param("id").isMongoId()],
};

exports.hhmm = hhmm;
