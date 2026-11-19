// System settings screen (S8): read every tab, save one tab as a whole, reset a tab to the
// server defaults, and the small public subset (name, support contact, maintenance notice).
const { body, param } = require("express-validator");
const { Setting } = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const { writeAudit } = require("../services/auditService");
const settings = require("../services/settingsService");
const { sendSms, smsEnabled, smslenzAccountStatus, toSriLankanE164 } = require("../services/smsService");
const { TABS, TAB_BY_ID } = require("../config/systemSettings");

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Field as the settings screen needs it. Secrets only say whether they are set. */
const present = (field) => {
  const value = settings.get(field.key);
  const { env, ...meta } = field;
  return {
    ...meta,
    source: settings.sourceOf(field.key),
    envName: env || null,
    ...(field.type === "secret" ? { value: "", isSet: Boolean(value) } : { value }),
  };
};

const tabsView = () => TABS.map((tab) => ({ id: tab.id, label: tab.label, description: tab.description, fields: tab.fields.map(present) }));

/**
 * Check one submitted value. Returns { remove: true } to drop the saved value (empty input),
 * { keep: true } for an untouched secret, or { value } to save.
 */
const check = (field, raw) => {
  if (field.type === "bool") {
    if (typeof raw !== "boolean") throw new Error("Choose on or off.");
    return { value: raw };
  }
  if (field.type === "int") {
    if (raw === "" || raw === null || raw === undefined) {
      if (field.required) throw new Error("Enter a number.");
      return { remove: true };
    }
    const n = Number(raw);
    if (!Number.isInteger(n) || n < field.min || n > field.max) throw new Error(`Enter a whole number from ${field.min} to ${field.max}.`);
    return { value: n };
  }
  if (typeof raw !== "string" && raw !== null && raw !== undefined) throw new Error("Enter text.");
  const text = (raw ?? "").trim();
  if (field.type === "secret") return text ? { value: text } : { keep: true };
  if (!text) {
    if (field.required) throw new Error("This can't be empty.");
    return { remove: true };
  }
  if (field.maxLength && text.length > field.maxLength) throw new Error(`Use ${field.maxLength} characters or fewer.`);
  if (field.type === "email" && !EMAIL.test(text)) throw new Error("Enter an email address like name@example.com.");
  if (field.type === "url") {
    let url;
    try { url = new URL(text); } catch { throw new Error("Enter a full web address starting with https://"); }
    if (!["http:", "https:"].includes(url.protocol)) throw new Error("Enter a full web address starting with https://");
  }
  if (field.type === "select" && !field.options.some((option) => option.value === text)) throw new Error("Choose one of the options.");
  return { value: text };
};

const redact = (field, value) => (field.type === "secret" ? (value ? "[SET]" : "[NOT SET]") : value);
const BY_SECRET = (tab, key) => tab.fields.find((f) => f.key === key)?.type === "secret";
const snapshotOf = (tab) => Object.fromEntries(tab.fields.map((f) => [f.key, redact(f, settings.get(f.key))]));

exports.getSystem = asyncHandler(async (_req, res) => {
  await settings.reload();
  return response(res, 200, "System settings", { tabs: tabsView() });
});

exports.saveTab = asyncHandler(async (req, res) => {
  const tab = TAB_BY_ID.get(req.params.tab);
  if (!tab) throw new AppError("Settings tab not found", 404);
  const values = req.body.values || {};
  const unknown = Object.keys(values).filter((key) => !tab.fields.some((f) => f.key === key));
  if (unknown.length) throw new AppError(`Unknown setting: ${unknown.join(", ")}`, 422, "UNKNOWN_SETTING");

  // Validate everything first; save nothing unless every field is valid.
  const errors = [];
  const plan = [];
  for (const field of tab.fields) {
    if (!(field.key in values)) continue;
    try {
      plan.push({ field, ...check(field, values[field.key]) });
    } catch (error) {
      errors.push({ field: field.key, message: error.message });
    }
  }
  if (errors.length) throw new AppError("Some settings need fixing", 422, "VALIDATION_FAILED", { errors });

  await settings.reload();
  const before = snapshotOf(tab);
  const changes = plan.filter((p) => !p.keep);
  await Promise.all(changes.map((p) => (p.remove
    ? Setting.deleteOne({ key: p.field.key, clinicId: null })
    : Setting.updateOne(
      { key: p.field.key, clinicId: null },
      { $set: { value: p.value, isSecret: p.field.type === "secret", updatedBy: req.user._id } },
      { upsert: true },
    ))));
  await settings.reload();
  const after = snapshotOf(tab);

  const changed = Object.keys(after).filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key])
    || (BY_SECRET(tab, key) && changes.some((p) => p.field.key === key)));
  if (changed.length) {
    const maintenanceSwitch = tab.id === "maintenance" && before["maintenance.enabled"] !== after["maintenance.enabled"];
    await writeAudit(req, {
      action: maintenanceSwitch ? (after["maintenance.enabled"] ? "settings.maintenance.enabled" : "settings.maintenance.disabled") : "settings.tab.saved",
      entity: "Setting",
      before: { tab: tab.id, ...Object.fromEntries(changed.map((k) => [k, before[k]])) },
      after: { tab: tab.id, ...Object.fromEntries(changed.map((k) => [k, after[k]])) },
      flagged: true,
    });
  }
  return response(res, 200, changed.length ? "Settings saved" : "Nothing changed", {
    tab: tabsView().find((t) => t.id === tab.id),
    changed,
  });
});

exports.resetTab = asyncHandler(async (req, res) => {
  const tab = TAB_BY_ID.get(req.params.tab);
  if (!tab) throw new AppError("Settings tab not found", 404);
  await settings.reload();
  const before = snapshotOf(tab);
  const result = await Setting.deleteMany({ clinicId: null, key: { $in: tab.fields.map((f) => f.key) } });
  await settings.reload();
  if (result.deletedCount) {
    await writeAudit(req, { action: "settings.tab.reset", entity: "Setting", before: { tab: tab.id, ...before }, after: { tab: tab.id, ...snapshotOf(tab) }, flagged: true });
  }
  return response(res, 200, result.deletedCount ? "Settings reset" : "Already using server defaults", {
    tab: tabsView().find((t) => t.id === tab.id),
    removed: result.deletedCount,
  });
});

/** Send one test SMS with the saved provider settings (S8 Integrations). */
exports.testSms = asyncHandler(async (req, res) => {
  let to;
  try {
    to = toSriLankanE164(req.body.to);
  } catch (error) {
    throw new AppError(error.message, 422, "INVALID_PHONE");
  }
  await settings.reload();
  const provider = settings.get("integrations.smsProvider");
  let result;
  try {
    result = await sendSms(to, "MediLink test message: SMS is set up correctly.", { force: true });
  } catch (error) {
    await writeAudit(req, { action: "settings.sms.test_failed", entity: "Setting", after: { provider, to, reason: error.message }, flagged: true });
    throw new AppError(error.message || "The SMS provider refused the message", 502, "SMS_FAILED");
  }
  await writeAudit(req, { action: "settings.sms.tested", entity: "Setting", after: { provider: result?.provider || provider, to } });
  const stub = result?.provider === "development-stub";
  return response(res, 200, stub ? "SMS isn't set up yet, so the message was only written to the server log" : "Test SMS sent", {
    provider: result?.provider || provider,
    delivered: !stub,
    creditBalance: result?.creditBalance ?? null,
    pages: result?.pages ?? null,
  });
});

/** SMSlenz credit balance and account status (S8 Integrations). Never cached: it's a live read. */
exports.smsBalance = asyncHandler(async (req, res) => {
  await settings.reload();
  if (settings.get("integrations.smsProvider") === "custom") {
    throw new AppError("Balance is only available for SMSlenz. Check your custom provider's own dashboard.", 422, "BALANCE_UNSUPPORTED");
  }
  try {
    return response(res, 200, "SMSlenz account status", { enabled: smsEnabled(), ...(await smslenzAccountStatus()) });
  } catch (error) {
    throw new AppError(error.message, error.code === "SMS_NOT_CONFIGURED" ? 422 : 502, error.code || "SMS_STATUS_FAILED");
  }
});

/** Public, no sign-in: what the sign-in and maintenance screens show. */
exports.publicSettings = asyncHandler(async (_req, res) => response(res, 200, "Public settings", {
  systemName: settings.get("general.systemName"),
  supportEmail: settings.get("general.supportEmail") || null,
  supportPhone: settings.get("general.supportPhone") || null,
  maintenance: { enabled: settings.get("maintenance.enabled"), message: settings.get("maintenance.message") },
  // Sign-in screens hide "send by text message" while SMS is switched off.
  smsEnabled: smsEnabled(),
}));

exports.validators = {
  tab: [param("tab").isIn(TABS.map((t) => t.id))],
  save: [param("tab").isIn(TABS.map((t) => t.id)), body("values").isObject()],
  testSms: [body("to").isString().trim().isLength({ min: 7, max: 20 })],
};
