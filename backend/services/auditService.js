const { AuditLog } = require("../models");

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
  const hour = new Date().getUTCHours();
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
    flagged: flagged || hour < 7 || hour >= 19,
  });
};

module.exports = { writeAudit, snapshot };
