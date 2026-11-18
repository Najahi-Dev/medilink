const { Clinic, Doctor, DoctorAvailability, Setting, TimeSlot } = require("../models");
const { parseTime, toDateWithMinutes, overlaps, clinicOpen, clinicToday } = require("../utils/schedule");

// Bookable TimeSlot documents are generated from each doctor's weekly availability, minus leave,
// blocks, holidays and closed hours. Generation is idempotent (unique doctorId + startsAt), so it
// is safe to run repeatedly: on a daily job, right after a schedule change, or from the admin
// "generate slots" endpoint.

const DEFAULT_BOOKING_WINDOW_DAYS = 30;
const MAX_BOOKING_WINDOW_DAYS = 90;

/**
 * Create missing available slots for one doctor between two calendar dates (inclusive).
 * @returns {Promise<number>} number of new slots
 */
const generateSlotsForDoctor = async ({ doctor, clinic, startDate, endDate, service = null, durationMinutes }) => {
  const start = new Date(startDate);
  start.setUTCHours(0, 0, 0, 0);
  const end = new Date(endDate);
  end.setUTCHours(23, 59, 59, 999);

  const availability = await DoctorAvailability.find({
    doctorId: doctor._id,
    isActive: true,
    $or: [{ type: "weekly" }, { type: { $in: ["leave", "block"] }, startAt: { $lte: end }, endAt: { $gte: start } }],
  }).lean();
  const timeOff = availability.filter((item) => ["leave", "block"].includes(item.type));
  const duration = service?.durationMinutes || Number(durationMinutes) || doctor.consultationDurationMinutes || 30;
  const timezone = clinic.timezone || "UTC";
  const now = new Date();
  const created = [];

  for (let day = new Date(start); day <= end; day.setUTCDate(day.getUTCDate() + 1)) {
    const dow = day.getUTCDay();
    const weekly = availability.filter((item) => item.type === "weekly" && item.dayOfWeek === dow);
    for (const rule of weekly) {
      if (rule.effectiveFrom && day < new Date(rule.effectiveFrom)) continue;
      if (rule.effectiveTo && day > new Date(rule.effectiveTo)) continue;
      const startMinute = parseTime(rule.startTime);
      const endMinute = parseTime(rule.endTime);
      for (let minute = startMinute; minute + duration <= endMinute; minute += duration) {
        const slotStart = toDateWithMinutes(day, minute, timezone);
        const slotEnd = toDateWithMinutes(day, minute + duration, timezone);
        if (slotStart <= now || !clinicOpen(clinic, day, minute, minute + duration)) continue;
        const blocked = timeOff.some((item) => overlaps(
          slotStart.getTime(), slotEnd.getTime(), new Date(item.startAt).getTime(), new Date(item.endAt).getTime(),
        ));
        if (!blocked) {
          created.push({
            doctorId: doctor._id,
            clinicId: doctor.clinicId,
            serviceId: service?._id,
            startsAt: slotStart,
            endsAt: slotEnd,
            status: "available",
          });
        }
      }
    }
  }

  if (!created.length) return 0;
  const result = await TimeSlot.bulkWrite(created.map((slot) => ({
    updateOne: {
      filter: { doctorId: slot.doctorId, startsAt: slot.startsAt },
      update: { $setOnInsert: slot },
      upsert: true,
    },
  })), { ordered: false });
  return result.upsertedCount;
};

const bookingWindowDays = async (clinicId) => {
  const setting = await Setting.findOne({ key: "bookingWindowDays", $or: [{ clinicId }, { clinicId: null }] })
    .sort({ clinicId: -1 }).lean();
  const value = Number(setting?.value) || DEFAULT_BOOKING_WINDOW_DAYS;
  return Math.min(Math.max(1, value), MAX_BOOKING_WINDOW_DAYS);
};

/** Keep one doctor's slots filled from today to the end of the clinic's booking window. */
const ensureRollingSlotsForDoctor = async (doctor, clinic) => {
  const resolvedClinic = clinic || await Clinic.findOne({ _id: doctor.clinicId, isActive: true }).lean();
  if (!resolvedClinic || !doctor.isActive) return 0;
  const today = clinicToday(resolvedClinic.timezone);
  const until = new Date(today);
  until.setUTCDate(until.getUTCDate() + (await bookingWindowDays(resolvedClinic._id)));
  return generateSlotsForDoctor({ doctor, clinic: resolvedClinic, startDate: today, endDate: until });
};

/** Daily job: fill the booking window for every active doctor at every active clinic. */
const ensureRollingSlots = async () => {
  const clinics = await Clinic.find({ isActive: true }).lean();
  let total = 0;
  for (const clinic of clinics) {
    const doctors = await Doctor.find({ clinicId: clinic._id, isActive: true }).lean();
    for (const doctor of doctors) {
      try {
        total += await ensureRollingSlotsForDoctor(doctor, clinic);
      } catch (error) {
        console.error(`[slots] generation failed for doctor ${doctor._id}:`, error?.message || error);
      }
    }
  }
  return total;
};

module.exports = { generateSlotsForDoctor, ensureRollingSlotsForDoctor, ensureRollingSlots, bookingWindowDays };
