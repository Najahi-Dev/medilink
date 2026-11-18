// Cross-clinic report (screen S6). Compares clinics, services, doctors or months over a date range
// (clinic-local days, at most 366). "Rescheduled" appointments are left out: each was replaced by a
// new one. Revenue is the sum of paid payments for the appointments in the range.
const mongoose = require("mongoose");
const { query } = require("express-validator");
const { Appointment, Clinic, Doctor, Service } = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const { clinicToday } = require("../utils/schedule");
const { APP_TIMEZONE } = require("../services/auditService");
const { localDayStart, csvCell } = require("./auditController");

const GROUPS = ["clinic", "service", "doctor", "month", "day", "weekday", "hour"];
/** Groupings that are points in time, listed in order with empty ones filled in. */
const TIME_GROUPS = ["month", "day", "weekday", "hour"];
const MAX_DAYS = 366;
const DEFAULT_DAYS = 90;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

const isoDay = (date) => date.toISOString().slice(0, 10);
const addDays = (day, n) => {
  const d = new Date(`${day}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return isoDay(d);
};
const rate = (part, whole) => (whole ? Math.round((part / whole) * 1000) / 10 : 0);
const monthOf = (field) => ({ $dateToString: { format: "%Y-%m", date: field, timezone: APP_TIMEZONE } });

/** "YYYY-MM" keys from the month of `start` to the month of `end`. */
const monthsBetween = (start, end) => {
  const keys = [];
  let [y, m] = start.split("-").map(Number);
  const [ey, em] = end.split("-").map(Number);
  while (y < ey || (y === ey && m <= em)) {
    keys.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return keys;
};

const parseClinicIds = (value) => {
  if (!value) return [];
  const list = (Array.isArray(value) ? value : String(value).split(",")).map((id) => id.trim()).filter(Boolean);
  return [...new Set(list)];
};

const metricsGroup = {
  total: { $sum: 1 },
  completed: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
  cancelled: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } },
  noShow: { $sum: { $cond: [{ $eq: ["$status", "no_show"] }, 1, 0] } },
  revenue: { $sum: "$paid" },
  patients: { $addToSet: "$patientId" },
  ratingSum: { $sum: { $ifNull: ["$rating", 0] } },
  reviews: { $sum: { $cond: [{ $gt: ["$rating", null] }, 1, 0] } },
};

const finish = (row = {}) => {
  const total = row.total || 0;
  return {
    total,
    completed: row.completed || 0,
    cancelled: row.cancelled || 0,
    noShow: row.noShow || 0,
    cancellationRate: rate(row.cancelled || 0, total),
    noShowRate: rate(row.noShow || 0, total),
    completionRate: rate(row.completed || 0, total),
    patients: row.patients?.length || 0,
    revenue: Math.round((row.revenue || 0) * 100) / 100,
    averageRating: row.reviews ? Math.round((row.ratingSum / row.reviews) * 10) / 10 : null,
    reviews: row.reviews || 0,
  };
};

/** Resolve the request into a validated range and filters. */
const readQuery = (q) => {
  const today = isoDay(clinicToday(APP_TIMEZONE));
  const endDate = q.endDate || today;
  const startDate = q.startDate || addDays(endDate, -(DEFAULT_DAYS - 1));
  if (!ISO_DAY.test(startDate) || !ISO_DAY.test(endDate)) throw new AppError("Use dates like 2026-11-18", 422, "INVALID_RANGE");
  const days = (new Date(endDate) - new Date(startDate)) / 86_400_000 + 1;
  if (days < 1) throw new AppError("The start date must be on or before the end date", 422, "INVALID_RANGE");
  if (days > MAX_DAYS) throw new AppError(`Choose a range of ${MAX_DAYS} days or less`, 422, "INVALID_RANGE");
  const groupBy = GROUPS.includes(q.groupBy) ? q.groupBy : "clinic";
  const clinicIds = parseClinicIds(q.clinicIds);
  return { startDate, endDate, days, groupBy, clinicIds, today };
};

const build = async (q) => {
  const { startDate, endDate, days, groupBy, clinicIds, today } = readQuery(q);
  const match = {
    startsAt: { $gte: localDayStart(startDate), $lt: localDayStart(endDate, 1) },
    status: { $ne: "rescheduled" },
    ...(clinicIds.length ? { clinicId: { $in: clinicIds.map((id) => new mongoose.Types.ObjectId(id)) } } : {}),
  };
  const key = {
    clinic: "$clinicId",
    service: "$serviceId",
    doctor: "$doctorId",
    month: monthOf("$startsAt"),
    day: { $dateToString: { format: "%Y-%m-%d", date: "$startsAt", timezone: APP_TIMEZONE } },
    // ISO weekday: 1 = Monday ... 7 = Sunday, in clinic time.
    weekday: { $toString: { $isoDayOfWeek: { date: "$startsAt", timezone: APP_TIMEZONE } } },
    hour: { $toString: { $hour: { date: "$startsAt", timezone: APP_TIMEZONE } } },
  }[groupBy];

  const [result] = await Appointment.aggregate([
    { $match: match },
    { $lookup: {
      from: "payments",
      let: { id: "$_id" },
      pipeline: [{ $match: { $expr: { $eq: ["$appointmentId", "$$id"] }, status: "paid" } }, { $group: { _id: null, amount: { $sum: "$amount" } } }],
      as: "payments",
    } },
    { $lookup: { from: "reviews", localField: "_id", foreignField: "appointmentId", as: "review" } },
    { $project: {
      status: 1, patientId: 1, clinicId: 1, serviceId: 1, doctorId: 1, startsAt: 1,
      paid: { $ifNull: [{ $first: "$payments.amount" }, 0] },
      rating: { $first: "$review.rating" },
    } },
    { $facet: {
      rows: [{ $group: { _id: key, ...metricsGroup } }],
      totals: [{ $group: { _id: null, ...metricsGroup } }],
      trend: [{ $group: { _id: monthOf("$startsAt"), total: { $sum: 1 }, cancelled: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } } } }],
    } },
  ]);

  const clinics = await Clinic.find().select("name code isActive").sort({ name: 1 }).lean();
  const clinicById = new Map(clinics.map((c) => [String(c._id), c]));
  const ids = result.rows.map((row) => row._id).filter(Boolean);

  // Labels for each group.
  let label = () => ({ label: "Unknown", detail: null });
  if (groupBy === "clinic") {
    label = (id) => {
      const c = clinicById.get(String(id));
      return c ? { label: c.name, detail: c.code, isActive: c.isActive } : { label: "Removed clinic", detail: null };
    };
  } else if (groupBy === "service") {
    const services = await Service.find({ _id: { $in: ids } }).select("name clinicId").lean();
    const byId = new Map(services.map((s) => [String(s._id), s]));
    label = (id) => {
      if (!id) return { label: "No service chosen", detail: null };
      const s = byId.get(String(id));
      return s ? { label: s.name, detail: clinicById.get(String(s.clinicId))?.code || null } : { label: "Removed service", detail: null };
    };
  } else if (groupBy === "doctor") {
    const doctors = await Doctor.find({ _id: { $in: ids } }).select("userId clinicId").populate("userId", "name").lean();
    const byId = new Map(doctors.map((d) => [String(d._id), d]));
    label = (id) => {
      const d = byId.get(String(id));
      return d ? { label: d.userId?.name || "Doctor", detail: clinicById.get(String(d.clinicId))?.code || null } : { label: "Removed doctor", detail: null };
    };
  } else {
    // Time groupings: the key itself ("2026-11", "2026-11-18", weekday "1"-"7", hour "0"-"23").
    label = (k) => ({ label: k, detail: null });
  }

  const rowByKey = new Map(result.rows.map((row) => [String(row._id), row]));
  let keys = result.rows.map((row) => row._id);
  // Show every chosen clinic (or every active clinic) and every month, even with no bookings.
  if (groupBy === "clinic") {
    const wanted = clinicIds.length ? clinicIds : clinics.filter((c) => c.isActive).map((c) => String(c._id));
    keys = [...new Set([...wanted, ...keys.map(String)])];
  }
  const months = monthsBetween(startDate.slice(0, 7), endDate.slice(0, 7));
  if (groupBy === "month") keys = months;
  if (groupBy === "day") keys = Array.from({ length: days }, (_, i) => addDays(startDate, i));
  if (groupBy === "weekday") keys = ["1", "2", "3", "4", "5", "6", "7"];
  if (groupBy === "hour") keys = Array.from({ length: 24 }, (_, h) => String(h));

  const rows = keys.map((k) => ({ key: k === null ? "none" : String(k), ...label(k), ...finish(rowByKey.get(String(k))) }));
  if (!TIME_GROUPS.includes(groupBy)) rows.sort((a, b) => b.total - a.total || a.label.localeCompare(b.label));

  const trendByMonth = new Map(result.trend.map((row) => [row._id, row]));
  return {
    range: { startDate, endDate, days, today, maxDays: MAX_DAYS, timezone: APP_TIMEZONE },
    groupBy,
    clinicIds,
    currency: "LKR",
    totals: finish(result.totals[0]),
    rows,
    trend: months.map((month) => ({ month, total: trendByMonth.get(month)?.total || 0, cancelled: trendByMonth.get(month)?.cancelled || 0 })),
    clinics: clinics.map((c) => ({ id: c._id, name: c.name, code: c.code, isActive: c.isActive })),
  };
};

const GROUP_HEADER = { clinic: "Clinic", service: "Service", doctor: "Doctor", month: "Month", day: "Day", weekday: "Weekday", hour: "Hour (clinic time)" };
const WEEKDAY = { 1: "Monday", 2: "Tuesday", 3: "Wednesday", 4: "Thursday", 5: "Friday", 6: "Saturday", 7: "Sunday" };
const csvLabel = (groupBy, row) => (groupBy === "weekday" ? WEEKDAY[row.key] : groupBy === "hour" ? `${row.key.padStart(2, "0")}:00` : row.label);

exports.crossClinic = asyncHandler(async (req, res) => {
  const report = await build(req.query);
  if (req.query.format !== "csv") return response(res, 200, "Cross-clinic report", report);
  return sendCsv(res, report);
});

/**
 * Clinic admin reports (C13): the same engine, always limited to the admin's own clinic and never
 * grouped by clinic. Other clinics' names are not returned.
 */
exports.clinicReport = asyncHandler(async (req, res) => {
  const groupBy = req.query.groupBy && req.query.groupBy !== "clinic" ? req.query.groupBy : "service";
  const report = await build({ ...req.query, groupBy, clinicIds: String(req.clinicId) });
  delete report.clinics;
  delete report.clinicIds;
  if (req.query.format !== "csv") return response(res, 200, "Clinic report", report);
  return sendCsv(res, report);
});

const sendCsv = (res, report) => {
  const header = [GROUP_HEADER[report.groupBy], report.groupBy === "clinic" ? "Code" : "Clinic", "Appointments", "Completed", "Cancelled", "No-shows",
    "Cancellation rate (%)", "No-show rate (%)", "Unique patients", `Revenue (${report.currency})`, "Average rating", "Reviews"];
  const line = (name, detail, m) => [name, detail ?? "", m.total, m.completed, m.cancelled, m.noShow, m.cancellationRate, m.noShowRate,
    m.patients, m.revenue.toFixed(2), m.averageRating ?? "", m.reviews];
  const lines = [
    header,
    ...report.rows.map((r) => line(csvLabel(report.groupBy, r), r.detail, r)),
    line("All", "", report.totals),
  ].map((cells) => cells.map(csvCell).join(","));
  res.setHeader("content-type", "text/csv; charset=utf-8");
  res.setHeader("content-disposition", `attachment; filename="medilink-report-by-${report.groupBy}-${report.range.startDate}-to-${report.range.endDate}.csv"`);
  return res.status(200).send(lines.join("\r\n"));
};

exports.validators = [
  query("startDate").optional().matches(ISO_DAY),
  query("endDate").optional().matches(ISO_DAY),
  query("groupBy").optional().isIn(GROUPS),
  query("format").optional().isIn(["json", "csv"]),
  query("clinicIds").optional().custom((value) => {
    const ids = parseClinicIds(value);
    if (ids.length > 50 || ids.some((id) => !mongoose.isValidObjectId(id) || !/^[a-f0-9]{24}$/i.test(id))) throw new Error("Invalid clinic list");
    return true;
  }),
];

exports.build = build;
