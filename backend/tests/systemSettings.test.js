// System settings (S8): tab validation, secrets, reset, env fallback and maintenance mode.
const assert = require("node:assert/strict");
const { after, before, beforeEach, test } = require("node:test");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || "test-access-secret";
process.env.OTP_EXPIRES_MINUTES = "7";
const models = require("../models");
const controller = require("../controllers/settingsController");
const settings = require("../services/settingsService");
const { maintenance } = require("../middleware/maintenance");

let replicaSet;
let admin;
const invoke = async (handler, req) => {
  let error;
  const res = { statusCode: undefined, body: undefined, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
  await handler({ get: () => undefined, headers: {}, ip: "127.0.0.1", user: admin, params: {}, body: {}, query: {}, ...req }, res, (e) => { error = e; });
  return { res, error };
};
const field = (data, tabId, key) => data.tabs.find((t) => t.id === tabId).fields.find((f) => f.key === key);

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ binary: { version: "8.2.6" }, replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_settings" });
});
beforeEach(async () => {
  await mongoose.connection.dropDatabase();
  settings.reset();
  admin = await models.User.create({ name: "Root", email: "root@example.test", role: "super_admin" });
});
after(async () => {
  await mongoose.disconnect();
  await replicaSet.stop();
});

test("values fall back to the environment, then the default, and report their source", async () => {
  const { res } = await invoke(controller.getSystem, {});
  const otp = field(res.body.data, "security", "security.otpExpiryMinutes");
  assert.equal(otp.value, 7);
  assert.equal(otp.source, "environment");
  assert.equal(otp.envName, "OTP_EXPIRES_MINUTES");
  const lock = field(res.body.data, "security", "security.lockoutMinutes");
  assert.deepEqual([lock.value, lock.source], [15, "default"]);
});

test("a tab saves all or nothing, and empty values fall back again", async () => {
  const bad = await invoke(controller.saveTab, { params: { tab: "security" }, body: { values: { "security.lockoutMinutes": 30, "security.maxFailedLogins": 99 } } });
  assert.equal(bad.error.code, "VALIDATION_FAILED");
  assert.deepEqual(bad.error.data.errors.map((e) => e.field), ["security.maxFailedLogins"]);
  assert.equal(await models.Setting.countDocuments(), 0, "nothing saved when one field is invalid");

  const unknown = await invoke(controller.saveTab, { params: { tab: "security" }, body: { values: { "general.systemName": "X" } } });
  assert.equal(unknown.error.code, "UNKNOWN_SETTING");

  const ok = await invoke(controller.saveTab, { params: { tab: "security" }, body: { values: { "security.lockoutMinutes": 30, "security.otpExpiryMinutes": 10 } } });
  assert.equal(ok.error, undefined);
  assert.deepEqual(ok.res.body.data.changed.sort(), ["security.lockoutMinutes", "security.otpExpiryMinutes"]);
  assert.equal(settings.get("security.lockoutMinutes"), 30);
  assert.equal(settings.get("security.otpExpiryMinutes"), 10);
  const audit = await models.AuditLog.findOne({ action: "settings.tab.saved" }).lean();
  assert.equal(audit.flagged, true);

  await invoke(controller.saveTab, { params: { tab: "security" }, body: { values: { "security.otpExpiryMinutes": "" } } });
  assert.equal(settings.get("security.otpExpiryMinutes"), 7, "clearing goes back to the environment value");

  const reset = await invoke(controller.resetTab, { params: { tab: "security" } });
  assert.equal(reset.res.body.data.removed, 1);
  assert.equal(settings.get("security.lockoutMinutes"), 15);
});

test("secrets are never returned and an empty secret keeps the saved one", async () => {
  await invoke(controller.saveTab, { params: { tab: "payments" }, body: { values: { "payments.payhereMerchantSecret": "s3cret", "payments.payhereReturnUrl": "https://example.test/paid" } } });
  const { res } = await invoke(controller.getSystem, {});
  const secret = field(res.body.data, "payments", "payments.payhereMerchantSecret");
  assert.deepEqual([secret.value, secret.isSet], ["", true]);
  assert.ok(!JSON.stringify(res.body).includes("s3cret"));

  await invoke(controller.saveTab, { params: { tab: "payments" }, body: { values: { "payments.payhereMerchantSecret": "" } } });
  assert.equal(settings.get("payments.payhereMerchantSecret"), "s3cret");
  const audits = await models.AuditLog.find({ action: "settings.tab.saved" }).lean();
  assert.ok(!JSON.stringify(audits).includes("s3cret"), "audit log never stores the secret");

  const badUrl = await invoke(controller.saveTab, { params: { tab: "payments" }, body: { values: { "payments.payhereReturnUrl": "javascript:alert(1)" } } });
  assert.equal(badUrl.error.code, "VALIDATION_FAILED");
});

test("maintenance mode blocks everyone except super admins and open routes", async () => {
  await invoke(controller.saveTab, { params: { tab: "maintenance" }, body: { values: { "maintenance.enabled": true, "maintenance.message": "Back at 10 PM." } } });
  assert.ok(await models.AuditLog.exists({ action: "settings.maintenance.enabled" }));

  const run = async (path, role) => {
    let passed = false;
    let error;
    const token = role && jwt.sign({ typ: "access", sub: "x", role, sid: "s" }, process.env.JWT_ACCESS_SECRET);
    await maintenance({ path, get: (h) => (h === "authorization" && token ? `Bearer ${token}` : undefined) }, {}, (e) => { if (e) error = e; else passed = true; });
    return { passed, error };
  };
  const blocked = await run("/appointments", "patient");
  assert.equal(blocked.error.code, "MAINTENANCE");
  assert.equal(blocked.error.statusCode, 503);
  assert.equal(blocked.error.message, "Back at 10 PM.");
  assert.equal((await run("/auth/patients/login")).error.code, "MAINTENANCE");
  assert.ok((await run("/appointments", "super_admin")).passed);
  assert.ok((await run("/auth/staff/login")).passed);
  assert.ok((await run("/settings/public")).passed);
  assert.ok((await run("/payments/payhere/notify")).passed);

  const pub = await invoke(controller.publicSettings, {});
  assert.deepEqual(pub.res.body.data.maintenance, { enabled: true, message: "Back at 10 PM." });

  await invoke(controller.saveTab, { params: { tab: "maintenance" }, body: { values: { "maintenance.enabled": false } } });
  assert.ok((await run("/appointments", "patient")).passed);
});

test("SMSlenz: sends the documented request, normalises numbers and reports refusals", async () => {
  const sms = require("../services/smsService");
  assert.equal(sms.toSriLankanE164("077 123 4567"), "+94771234567");
  assert.equal(sms.toSriLankanE164("94771234567"), "+94771234567");
  assert.equal(sms.toSriLankanE164("+94771234567"), "+94771234567");
  assert.throws(() => sms.toSriLankanE164("12"));

  await invoke(controller.saveTab, {
    params: { tab: "integrations" },
    body: { values: { "integrations.smsProvider": "smslenz", "integrations.smslenzUserId": "12", "integrations.smslenzApiKey": "key-123", "notifications.smsFrom": "SMSlenzDEMO" } },
  });
  const realFetch = global.fetch;
  const calls = [];
  try {
    global.fetch = async (url, init) => {
      calls.push({ url, body: JSON.parse(init.body) });
      return new Response(JSON.stringify({ success: true, message: "SMS sent successfully", data: { campaign_id: 42, pages: 1, sms_credit_balance: "2,513.95" } }), { status: 200 });
    };
    const ok = await invoke(controller.testSms, { body: { to: "0771234567" } });
    assert.equal(ok.error, undefined);
    assert.deepEqual(ok.res.body.data, { provider: "smslenz", delivered: true, creditBalance: "2,513.95", pages: 1 });
    assert.equal(calls[0].url, "https://smslenz.lk/api/send-sms");
    assert.deepEqual({ ...calls[0].body, message: undefined }, { user_id: "12", api_key: "key-123", sender_id: "SMSlenzDEMO", contact: "+94771234567", message: undefined });

    global.fetch = async () => new Response(JSON.stringify({ success: false, message: "Invalid API key" }), { status: 401 });
    const bad = await invoke(controller.testSms, { body: { to: "+94771234567" } });
    assert.equal(bad.error.code, "SMS_FAILED");
    assert.match(bad.error.message, /Invalid API key/);
    assert.ok(!bad.error.message.includes("key-123"), "the API key never appears in errors");
    assert.ok(await models.AuditLog.exists({ action: "settings.sms.test_failed" }));
  } finally {
    global.fetch = realFetch;
  }
});
