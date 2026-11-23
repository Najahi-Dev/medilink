// Browser push: devices switch it on/off (any signed-in person), a test push, and the on/off switch
// plus message templates for the super admin (system-wide) and clinic admins (their clinic).
const { body } = require("express-validator");
const { PushSubscription } = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const { writeAudit } = require("../services/auditService");
const push = require("../services/pushService");
const { PLACEHOLDERS } = require("../config/pushTemplates");

exports.publicKey = asyncHandler(async (_req, res) => {
  const { publicKey } = await push.vapidKeys();
  return response(res, 200, "Push key", { publicKey });
});

exports.subscribe = asyncHandler(async (req, res) => {
  const { endpoint, keys } = req.body;
  // One browser = one endpoint. If someone else signed in on this browser before, it moves to
  // the person signed in now, so pushes never reach the wrong account.
  await PushSubscription.updateOne(
    { endpoint },
    { $set: { userId: req.user._id, keys: { p256dh: keys.p256dh, auth: keys.auth }, userAgent: String(req.get("user-agent") || "").slice(0, 300) } },
    { upsert: true },
  );
  return response(res, 200, "Browser notifications are on for this device", null);
});

exports.unsubscribe = asyncHandler(async (req, res) => {
  await PushSubscription.deleteOne({ endpoint: req.body.endpoint, userId: req.user._id });
  return response(res, 200, "Browser notifications are off for this device", null);
});

exports.test = asyncHandler(async (req, res) => {
  const result = await push.pushTest(req.user);
  if (!result.devices) throw new AppError("Turn on browser notifications on this device first.", 422, "NO_PUSH_DEVICE");
  if (!result.delivered) throw new AppError("We couldn't reach this device. Turn notifications off and on again.", 502, "PUSH_FAILED");
  return response(res, 200, "Test notification sent", result);
});

// ---------- Super admin: system-wide ----------

exports.getSystem = asyncHandler(async (_req, res) => {
  const system = await push.readConfig(null);
  return response(res, 200, "Push settings", { enabled: system.enabled !== false, types: push.resolveTypes(system, null), placeholders: PLACEHOLDERS });
});

exports.saveSystem = asyncHandler(async (req, res) => {
  const before = await push.readConfig(null);
  const value = push.cleanConfig(req.body);
  await push.writeConfig(null, value, req.user._id);
  await writeAudit(req, { action: "push.settings.updated", entity: "Setting", before, after: value });
  return response(res, 200, "Push settings saved", { enabled: value.enabled !== false, types: push.resolveTypes(value, null), placeholders: PLACEHOLDERS });
});

// ---------- Clinic admin: their clinic overrides ----------

exports.getClinic = asyncHandler(async (req, res) => {
  const [system, clinic] = await Promise.all([push.readConfig(null), push.readConfig(req.clinicId)]);
  return response(res, 200, "Push settings", {
    systemEnabled: system.enabled !== false,
    enabled: clinic.enabled !== false,
    types: push.resolveTypes(system, clinic),
    placeholders: PLACEHOLDERS,
  });
});

exports.saveClinic = asyncHandler(async (req, res) => {
  const before = await push.readConfig(req.clinicId);
  const value = push.cleanConfig(req.body);
  await push.writeConfig(req.clinicId, value, req.user._id);
  await writeAudit(req, { action: "push.clinic_settings.updated", entity: "Setting", clinicId: req.clinicId, before, after: value });
  const system = await push.readConfig(null);
  return response(res, 200, "Push settings saved", {
    systemEnabled: system.enabled !== false,
    enabled: value.enabled !== false,
    types: push.resolveTypes(system, value),
    placeholders: PLACEHOLDERS,
  });
});

const httpsUrl = (field) => body(field).isURL({ protocols: ["https"], require_protocol: true }).isLength({ max: 1000 });
exports.validators = {
  subscribe: [httpsUrl("endpoint"), body("keys.p256dh").isString().isLength({ min: 20, max: 200 }), body("keys.auth").isString().isLength({ min: 8, max: 100 })],
  unsubscribe: [body("endpoint").isString().isLength({ max: 1000 })],
  config: [body("enabled").optional().isBoolean(), body("types").optional().isObject()],
};
