// The signed-in staff member's own clinic (CA-0). Every query is scoped by `clinicScope`
// (req.clinicId), so nobody can read another clinic through these routes.
const { Appointment, Clinic, ClinicStaff, Doctor, Service, SupportTicket } = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const { clinicToday, toDateWithMinutes } = require("../utils/schedule");
const { APP_TIMEZONE } = require("../services/auditService");

const OPEN_TICKET = ["open", "in_progress", "waiting"];
const timezoneOf = (clinic) => clinic.timezone || APP_TIMEZONE;

/** Clinic details plus how many active doctors, reception staff and services it has. */
exports.myClinic = asyncHandler(async (req, res) => {
  const clinic = await Clinic.findById(req.clinicId).lean();
  if (!clinic) throw new AppError("Clinic not found", 404);
  const [doctors, reception, services] = await Promise.all([
    Doctor.countDocuments({ clinicId: clinic._id, isActive: true }),
    ClinicStaff.countDocuments({ clinicId: clinic._id, role: "receptionist", isActive: true }),
    Service.countDocuments({ clinicId: clinic._id, isActive: true }),
  ]);
  return response(res, 200, "Clinic", {
    id: clinic._id,
    name: clinic.name,
    code: clinic.code,
    address: clinic.address || null,
    city: clinic.city || null,
    phone: clinic.phone || null,
    email: clinic.email || null,
    location: clinic.location?.lat !== undefined ? clinic.location : null,
    timezone: timezoneOf(clinic),
    isActive: clinic.isActive,
    openingHours: clinic.openingHours || [],
    // Closures from today on, with the optional reason (CA-1). Past ones are history.
    closures: (clinic.holidays || [])
      .map((d) => new Date(d).toISOString().slice(0, 10))
      .filter((date) => date >= clinicToday(timezoneOf(clinic)).toISOString().slice(0, 10))
      .sort()
      .map((date) => ({ date, reason: clinic.closureNotes?.[date] ?? (clinic.closureNotes instanceof Map ? clinic.closureNotes.get(date) : undefined) ?? null })),
    today: clinicToday(timezoneOf(clinic)).toISOString().slice(0, 10),
    counts: { doctors, reception, services },
  });
});

/**
 * Clinic dashboard charts (CA-9, C3), from the report engine limited to this clinic: 12 months of
 * appointments, busiest hours and weekdays (90 days), doctor workload (30 days), service demand
 * (90 days), and this month against last month. Clinic time; rescheduled bookings counted once.
 */
exports.overview = asyncHandler(async (req, res) => {
  const { build } = require("./reportsController");
  const today = clinicToday(APP_TIMEZONE).toISOString().slice(0, 10);
  const back = (days) => {
    const d = new Date(`${today}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - days);
    return d.toISOString().slice(0, 10);
  };
  const yearStart = (() => {
    const d = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - 11);
    return d.toISOString().slice(0, 10);
  })();
  const clinicIds = String(req.clinicId);
  const [months, hours, weekdays, doctors, services] = await Promise.all([
    build({ groupBy: "month", startDate: yearStart, endDate: today, clinicIds }),
    build({ groupBy: "hour", startDate: back(89), endDate: today, clinicIds }),
    build({ groupBy: "weekday", startDate: back(89), endDate: today, clinicIds }),
    build({ groupBy: "doctor", startDate: back(29), endDate: today, clinicIds }),
    build({ groupBy: "service", startDate: back(89), endDate: today, clinicIds }),
  ]);
  const [lastMonth, thisMonth] = months.rows.slice(-2);
  const pick = ({ key, label, total, completed, cancelled, noShow, cancellationRate, noShowRate, completionRate, revenue, averageRating, reviews, patients }) => ({
    key, label, total, completed, cancelled, noShow, cancellationRate, noShowRate, completionRate, revenue, averageRating, reviews, patients,
  });
  return response(res, 200, "Clinic overview", {
    timezone: APP_TIMEZONE,
    today,
    currency: months.currency,
    thisMonth: pick(thisMonth),
    lastMonth: pick(lastMonth),
    months: months.rows.map(pick),
    hours: hours.rows.map((r) => ({ key: r.key, total: r.total })),
    weekdays: weekdays.rows.map((r) => ({ key: r.key, total: r.total })),
    doctors30d: doctors.rows.map(pick),
    services90d: services.rows.map(pick),
    totals30d: doctors.totals,
  });
});

/**
 * Today at the clinic, in clinic time: counts by stage, every appointment of the day, the next
 * seven days' bookings, and open complaints and inquiries. Rescheduled bookings are left out
 * (each was replaced by a new one).
 */
exports.today = asyncHandler(async (req, res) => {
  const clinic = await Clinic.findById(req.clinicId).select("name timezone").lean();
  if (!clinic) throw new AppError("Clinic not found", 404);
  const timezone = timezoneOf(clinic);
  const day = clinicToday(timezone);
  const start = toDateWithMinutes(day, 0, timezone);
  const next = new Date(day);
  next.setUTCDate(next.getUTCDate() + 1);
  const end = toDateWithMinutes(next, 0, timezone);
  const weekEnd = new Date(day);
  weekEnd.setUTCDate(weekEnd.getUTCDate() + 8);

  const match = { clinicId: req.clinicId, startsAt: { $gte: start, $lt: end }, status: { $ne: "rescheduled" } };
  const [appointments, upcoming, openTickets, tickets] = await Promise.all([
    Appointment.find(match)
      .sort({ startsAt: 1 })
      .limit(200)
      .select("startsAt endsAt status consultationType bookingReference bookingSource checkedInAt patientId doctorId serviceId")
      .populate("patientId", "name patientId")
      .populate({ path: "doctorId", select: "userId", populate: { path: "userId", select: "name" } })
      .populate("serviceId", "name")
      .lean(),
    Appointment.countDocuments({
      clinicId: req.clinicId,
      startsAt: { $gte: end, $lt: toDateWithMinutes(weekEnd, 0, timezone) },
      status: { $in: ["pending", "confirmed"] },
    }),
    SupportTicket.countDocuments({ clinicId: req.clinicId, status: { $in: OPEN_TICKET } }),
    SupportTicket.find({ clinicId: req.clinicId, status: { $in: OPEN_TICKET } })
      .sort({ createdAt: -1 })
      .limit(5)
      .select("subject status createdAt createdBy")
      .populate("createdBy", "name role")
      .lean(),
  ]);

  const count = (statuses) => appointments.filter((a) => statuses.includes(a.status)).length;
  return response(res, 200, "Today at the clinic", {
    date: day.toISOString().slice(0, 10),
    timezone,
    counts: {
      total: appointments.length,
      waiting: count(["pending", "confirmed"]),
      arrived: count(["arrived", "in_progress"]),
      completed: count(["completed"]),
      cancelled: count(["cancelled"]),
      noShow: count(["no_show"]),
    },
    upcomingNext7Days: upcoming,
    openTickets,
    appointments: appointments.map((a) => ({
      id: a._id,
      startsAt: a.startsAt,
      endsAt: a.endsAt || null,
      status: a.status,
      consultationType: a.consultationType,
      bookingReference: a.bookingReference || null,
      bookingSource: a.bookingSource,
      checkedInAt: a.checkedInAt || null,
      patient: a.patientId ? { name: a.patientId.name, patientId: a.patientId.patientId || null } : null,
      doctor: a.doctorId?.userId ? { name: a.doctorId.userId.name } : null,
      service: a.serviceId ? { name: a.serviceId.name } : null,
    })),
    tickets: tickets.map((t) => ({
      id: t._id,
      subject: t.subject,
      status: t.status,
      createdAt: t.createdAt,
      createdBy: t.createdBy ? { name: t.createdBy.name, role: t.createdBy.role } : null,
    })),
  });
});
