const { AuditLog } = require("../models");

// Clinics work in local time; "out of hours" means before 07:00 or from 19:00 there.
const APP_TIMEZONE = process.env.APP_TIMEZONE || "Asia/Colombo";
const WORK_START_HOUR = 7;
const WORK_END_HOUR = 19;
// Actions that record something that did not succeed (failed sign-in, refused permission…).
const FAILURE_PATTERN = /[._](failed|inactive|exhausted|denied|locked|mismatch|reuse_detected)$/;

const hourFormat = new Intl.DateTimeFormat("en-GB", { timeZone: APP_TIMEZONE, hour: "2-digit", hourCycle: "h23" });
/** Hour of day (0–23) of `date` in APP_TIMEZONE. */
const localHour = (date = new Date()) => Number(hourFormat.format(new Date(date)));

const snapshot = (value) => {
  if (!value) return null;
  const plain = typeof value.toObject === "function" ? value.toObject() : value;
  const safe = { ...plain };
  for (const key of [
    "passwordHash", "otpHash", "otpExpiresAt", "otpAttempts", "otpLastSentAt", "otpPurpose",
    "pendingContact", "pendingContactField", "mfaSecret", "mfaPendingSecret", "mfaChallengeId",
    "mfaChallengeExpiresAt", "backupCodeHashes",
  ]) {
    delete safe[key];
  }
  if (safe.isSecret === true && Object.hasOwn(safe, "value")) safe.value = "[REDACTED]";
  return safe;
};

const writeAudit = async (req, { action, entity, entityId, before, after, clinicId, flagged = false }) => {
  return AuditLog.create({
    actorId: req.user?._id,
    actorRole: req.user?.role || "anonymous",
    clinicId: clinicId || req.clinicId,
    action,
    entity,
    entityId: entityId ? String(entityId) : undefined,
    ip: req.ip,
    userAgent: req.get("user-agent"),
    before: snapshot(before),
    after: snapshot(after),
    // "Flagged" is for suspicious events only; out-of-hours is worked out separately when listing.
    flagged: Boolean(flagged),
  });
};

module.exports = { writeAudit, snapshot, localHour, APP_TIMEZONE, WORK_START_HOUR, WORK_END_HOUR, FAILURE_PATTERN };
