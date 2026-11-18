// Super admin dashboard (screen S2): headline numbers, 12-month trends, appointments by clinic,
// service demand, clinic performance and recent audit events. Months are clinic-local
// (APP_TIMEZONE). "Rescheduled" appointments are left out of counts: each is replaced by a new one.
const { Appointment, AuditLog, Clinic, Doctor, Service, User } = require("../models");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const { toDateWithMinutes, clinicToday } = require("../utils/schedule");
const { APP_TIMEZONE } = require("../services/auditService");
const { recent } = require("./auditController");

const COUNTED = { $ne: "rescheduled" };
const ROLES = ["super_admin", "clinic_admin", "doctor", "receptionist", "patient"];

/** Local month start (as an instant) `offset` months from the current local month. */
function monthStart(offset = 0, now = new Date()) {
  const today = clinicToday(APP_TIMEZONE, now);
  const day = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + offset, 1));
  return toDateWithMinutes(day, 0, APP_TIMEZONE);
}

/** The last `count` local months as "YYYY-MM" keys, oldest first. */
function monthKeys(count, now = new Date()) {
  const today = clinicToday(APP_TIMEZONE, now);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - (count - 1 - i), 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

const monthOf = (field) => ({ $dateToString: { format: "%Y-%m", date: field, timezone: APP_TIMEZONE } });
const rate = (part, whole) => (whole ? Math.round((part / whole) * 1000) / 10 : 0);

exports.overview = asyncHandler(async (_req, res) => {
  const now = new Date();
  const thisMonth = monthStart(0, now);
  const lastMonth = monthStart(-1, now);
  const nextMonth = monthStart(1, now);
  const yearAgo = monthStart(-11, now);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86_400_000);
  const ninetyDaysAgo = new Date(now.getTime() - 90 * 86_400_000);
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000);
  const months = monthKeys(12, now);

  const [
    clinics, usersByRole, monthStatus, lastMonthCount, newPatients, newPatientsLastMonth,
    alerts7d, failedSignIns7d, trendRows, growthRows, clinicRows, doctorRows, serviceRows,
  ] = await Promise.all([
    Clinic.find().select("name code isActive").sort({ name: 1 }).lean(),
    User.aggregate([{ $group: { _id: { role: "$role", active: "$isActive" }, count: { $sum: 1 } } }]),
    Appointment.aggregate([
      { $match: { startsAt: { $gte: thisMonth, $lt: nextMonth }, status: COUNTED } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    Appointment.countDocuments({ startsAt: { $gte: lastMonth, $lt: thisMonth }, status: COUNTED }),
    User.countDocuments({ role: "patient", createdAt: { $gte: thisMonth, $lt: nextMonth } }),
    User.countDocuments({ role: "patient", createdAt: { $gte: lastMonth, $lt: thisMonth } }),
    AuditLog.countDocuments({ flagged: true, createdAt: { $gte: weekAgo } }),
    AuditLog.countDocuments({ action: "auth.login.failed", createdAt: { $gte: weekAgo } }),
    Appointment.aggregate([
      { $match: { startsAt: { $gte: yearAgo, $lt: nextMonth }, status: COUNTED } },
      { $group: { _id: { month: monthOf("$startsAt"), cancelled: { $eq: ["$status", "cancelled"] } }, count: { $sum: 1 } } },
    ]),
    User.aggregate([
      { $match: { createdAt: { $gte: yearAgo, $lt: nextMonth } } },
      { $group: { _id: { month: monthOf("$createdAt"), patient: { $eq: ["$role", "patient"] } }, count: { $sum: 1 } } },
    ]),
    Appointment.aggregate([
      { $match: { startsAt: { $gte: thirtyDaysAgo, $lt: now }, status: COUNTED } },
      { $group: { _id: { clinic: "$clinicId", status: "$status" }, count: { $sum: 1 } } },
    ]),
    Doctor.aggregate([{ $match: { isActive: true } }, { $group: { _id: "$clinicId", count: { $sum: 1 } } }]),
    Appointment.aggregate([
      { $match: { startsAt: { $gte: ninetyDaysAgo }, status: COUNTED, serviceId: { $ne: null } } },
      { $group: { _id: "$serviceId", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 8 },
    ]),
  ]);

  // Headline numbers.
  const activeByRole = Object.fromEntries(ROLES.map((role) => [role, 0]));
  for (const row of usersByRole) if (row._id.active && activeByRole[row._id.role] !== undefined) activeByRole[row._id.role] += row.count;
  const statusCount = Object.fromEntries(monthStatus.map((row) => [row._id, row.count]));
  const appointmentsThisMonth = monthStatus.reduce((sum, row) => sum + row.count, 0);

  // Trends: every month present, even with no data.
  const trend = months.map((month) => ({ month, total: 0, cancelled: 0 }));
  const trendByMonth = new Map(trend.map((t) => [t.month, t]));
  for (const row of trendRows) {
    const t = trendByMonth.get(row._id.month);
    if (!t) continue;
    t.total += row.count;
    if (row._id.cancelled) t.cancelled += row.count;
  }
  const growth = months.map((month) => ({ month, total: 0, patients: 0 }));
  const growthByMonth = new Map(growth.map((g) => [g.month, g]));
  for (const row of growthRows) {
    const g = growthByMonth.get(row._id.month);
    if (!g) continue;
    g.total += row.count;
    if (row._id.patient) g.patients += row.count;
  }

  // Clinic performance over the last 30 days (every clinic, even with no bookings).
  const doctorsByClinic = new Map(doctorRows.map((row) => [String(row._id), row.count]));
  const perClinic = new Map(clinics.map((c) => [String(c._id), {
    id: c._id, name: c.name, code: c.code, isActive: c.isActive, doctors: doctorsByClinic.get(String(c._id)) || 0,
    total: 0, completed: 0, cancelled: 0, noShow: 0,
  }]));
  for (const row of clinicRows) {
    const c = perClinic.get(String(row._id.clinic));
    if (!c) continue;
    c.total += row.count;
    if (row._id.status === "completed") c.completed += row.count;
    if (row._id.status === "cancelled") c.cancelled += row.count;
    if (row._id.status === "no_show") c.noShow += row.count;
  }
  const clinicPerformance = [...perClinic.values()]
    .map((c) => ({ ...c, cancellationRate: rate(c.cancelled, c.total), noShowRate: rate(c.noShow, c.total) }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));

  const services = await Service.find({ _id: { $in: serviceRows.map((row) => row._id) } }).select("name clinicId").populate("clinicId", "code").lean();
  const serviceById = new Map(services.map((s) => [String(s._id), s]));
  const serviceDemand = serviceRows.map((row) => {
    const service = serviceById.get(String(row._id));
    return { id: row._id, name: service?.name || "Removed service", clinicCode: service?.clinicId?.code || null, count: row.count };
  });

  return response(res, 200, "System overview", {
    generatedAt: now,
    timezone: APP_TIMEZONE,
    kpis: {
      activeClinics: clinics.filter((c) => c.isActive).length,
      inactiveClinics: clinics.filter((c) => !c.isActive).length,
      activeUsers: Object.values(activeByRole).reduce((a, b) => a + b, 0),
      activeByRole,
      appointmentsThisMonth,
      appointmentsLastMonth: lastMonthCount,
      cancelledThisMonth: statusCount.cancelled || 0,
      cancellationRateThisMonth: rate(statusCount.cancelled || 0, appointmentsThisMonth),
      newPatientsThisMonth: newPatients,
      newPatientsLastMonth,
      securityAlerts7d: alerts7d,
      failedSignIns7d,
    },
    appointmentTrend: trend,
    userGrowth: growth,
    clinicPerformance,
    serviceDemand,
    recentAudit: await recent(8),
  });
});

exports.monthStart = monthStart;
exports.monthKeys = monthKeys;
