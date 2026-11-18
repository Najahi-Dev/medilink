// Audit logs (screen S7): read-only list with filters, a before / after view, and CSV export.
// Dates and "out of hours" use the clinics' local time (APP_TIMEZONE, default Asia/Colombo), not UTC.
const { AuditLog, User, Clinic } = require("../models");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const pagination = require("../utils/pagination");
const { toDateWithMinutes } = require("../utils/schedule");
const { APP_TIMEZONE, WORK_START_HOUR, WORK_END_HOUR, FAILURE_PATTERN, localHour } = require("../services/auditService");

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** "2026-11-18" → the instant local midnight starts, in APP_TIMEZONE. */
const localDayStart = (isoDay, addDays = 0) => {
  const day = new Date(`${isoDay.slice(0, 10)}T00:00:00.000Z`);
  day.setUTCDate(day.getUTCDate() + addDays);
  return toDateWithMinutes(day, 0, APP_TIMEZONE);
};

/** Shared by the list and the export, so a downloaded file always matches what is on screen. */
async function buildFilter(query) {
  const and = [];
  if (query.action) and.push({ action: query.action });
  if (query.area) and.push({ action: { $regex: `^${escapeRegex(query.area)}\\.` } });
  if (query.entity) and.push({ entity: query.entity });
  if (query.role) and.push({ actorRole: query.role });
  if (query.clinicId) and.push({ clinicId: query.clinicId });
  if (query.actorId) and.push({ actorId: query.actorId });
  if (query.flagged === "true") and.push({ flagged: true });
  if (query.result === "failure") and.push({ action: { $regex: FAILURE_PATTERN.source } });
  if (query.result === "success") and.push({ action: { $not: FAILURE_PATTERN } });
  if (query.startDate || query.endDate) {
    const range = {};
    if (query.startDate) range.$gte = localDayStart(query.startDate);
    if (query.endDate) range.$lt = localDayStart(query.endDate, 1);
    and.push({ createdAt: range });
  }
  if (query.offHours === "true") {
    const hour = { $hour: { date: "$createdAt", timezone: APP_TIMEZONE } };
    and.push({ $expr: { $or: [{ $lt: [hour, WORK_START_HOUR] }, { $gte: [hour, WORK_END_HOUR] }] } });
  }
  if (query.search) {
    // Who did it, or who it happened to (e.g. failed sign-ins on an account).
    const pattern = { $regex: escapeRegex(query.search), $options: "i" };
    const ids = await User.find({ $or: [{ name: pattern }, { email: pattern }] }).select("_id").limit(200).lean();
    and.push({
      $or: [
        { actorId: { $in: ids.map((u) => u._id) } },
        { entityId: { $in: ids.map((u) => String(u._id)) } },
        { action: pattern },
        { ip: pattern },
      ],
    });
  }
  return and.length ? { $and: and } : {};
}

/** Attach actor, subject (the account an auth event was about) and clinic names. */
async function present(logs) {
  const userIds = new Set();
  for (const log of logs) {
    if (log.actorId) userIds.add(String(log.actorId));
    if (log.entity === "User" && log.entityId) userIds.add(log.entityId);
  }
  const [users, clinics] = await Promise.all([
    User.find({ _id: { $in: [...userIds] } }).select("name email role").lean(),
    Clinic.find({ _id: { $in: logs.map((l) => l.clinicId).filter(Boolean) } }).select("name code").lean(),
  ]);
  const userById = new Map(users.map((u) => [String(u._id), { id: u._id, name: u.name, email: u.email, role: u.role }]));
  const clinicById = new Map(clinics.map((c) => [String(c._id), { id: c._id, name: c.name, code: c.code }]));
  return logs.map((log) => {
    const hour = localHour(log.createdAt);
    return {
      id: log._id,
      createdAt: log.createdAt,
      action: log.action,
      entity: log.entity,
      entityId: log.entityId,
      actorRole: log.actorRole,
      actor: log.actorId ? userById.get(String(log.actorId)) || { id: log.actorId, name: "Deleted account" } : null,
      subject: log.entity === "User" && log.entityId ? userById.get(log.entityId) || null : null,
      clinic: log.clinicId ? clinicById.get(String(log.clinicId)) || null : null,
      ip: log.ip,
      userAgent: log.userAgent,
      before: log.before ?? null,
      after: log.after ?? null,
      flagged: Boolean(log.flagged),
      offHours: hour < WORK_START_HOUR || hour >= WORK_END_HOUR,
      result: FAILURE_PATTERN.test(log.action) ? "failure" : "success",
    };
  });
}

exports.list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const filter = await buildFilter(req.query);
  const sort = { createdAt: req.query.sortOrder === "asc" ? 1 : -1, _id: -1 };
  const [logs, total, actions, entities, clinics] = await Promise.all([
    AuditLog.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    AuditLog.countDocuments(filter),
    AuditLog.distinct("action"),
    AuditLog.distinct("entity"),
    Clinic.find().select("name code").sort({ name: 1 }).lean(),
  ]);
  return response(res, 200, "Audit logs retrieved", {
    items: await present(logs),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    filters: {
      actions: actions.sort(),
      areas: [...new Set(actions.map((a) => a.split(".")[0]))].sort(),
      entities: entities.sort(),
      clinics: clinics.map((c) => ({ id: c._id, name: c.name, code: c.code })),
      timezone: APP_TIMEZONE,
      workingHours: { start: WORK_START_HOUR, end: WORK_END_HOUR },
    },
  });
});

const csvCell = (value) => {
  const text = value === null || value === undefined ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
  // Neutralise spreadsheet formulas (CSV injection) and quote every cell.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

exports.exportCsv = asyncHandler(async (req, res) => {
  const filter = await buildFilter(req.query);
  const logs = await AuditLog.find(filter).sort({ createdAt: -1, _id: -1 }).limit(10_000).lean();
  const rows = await present(logs);
  const local = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  });
  const header = ["Time (" + APP_TIMEZONE + ")", "Action", "Result", "Actor", "Actor email", "Role", "About account", "Entity", "Entity ID", "Clinic", "IP address", "Flagged", "Out of hours", "Before", "After"];
  const lines = rows.map((r) => [
    local.format(new Date(r.createdAt)).replace(",", ""),
    r.action, r.result, r.actor?.name, r.actor?.email, r.actorRole, r.subject?.email || r.subject?.name, r.entity, r.entityId,
    r.clinic ? `${r.clinic.name} (${r.clinic.code})` : "", r.ip, r.flagged ? "yes" : "no", r.offHours ? "yes" : "no", r.before, r.after,
  ].map(csvCell).join(","));
  res.setHeader("content-type", "text/csv; charset=utf-8");
  res.setHeader("content-disposition", 'attachment; filename="medilink-audit-log.csv"');
  return res.status(200).send([header.map(csvCell).join(","), ...lines].join("\r\n"));
});

/** The newest `count` entries, shaped like the list (for the dashboard). */
exports.recent = async (count) => present(await AuditLog.find().sort({ createdAt: -1, _id: -1 }).limit(count).lean());

exports.buildFilter = buildFilter;

exports.localDayStart = localDayStart;
exports.csvCell = csvCell;
