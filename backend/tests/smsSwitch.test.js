// SMS master switch (S8 Integrations → "Send text messages"): when off, nothing is texted, sign-in
// codes fall back to email, a code to a new mobile number is refused, and "Send test SMS" still works.
const assert = require("node:assert/strict");
const { after, afterEach, before, test } = require("node:test");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

const models = require("../models");
const auditService = require("../services/auditService");
auditService.writeAudit = async () => {};
const { configureSmsProvider, sendSms, smsEnabled } = require("../services/smsService");
const sent = [];
configureSmsProvider(async (m) => {
  sent.push(m);
  return { accepted: true };
});
const auth = require("../controllers/authController");
const { flushBackground } = require("../services/notificationService");

let replicaSet;
const invoke = async (handler, req) => {
  let error;
  const res = { statusCode: undefined, body: undefined, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
  await handler({ ip: "127.0.0.1", get: () => "test", headers: {}, params: {}, query: {}, body: {}, ...req }, res, (e) => { error = e; });
  return { res, error };
};

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ binary: { version: "8.2.6" }, replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_sms_switch" });
});
afterEach(async () => {
  delete process.env.SMS_ENABLED;
  sent.length = 0;
  await mongoose.connection.dropDatabase();
});
after(async () => {
  await flushBackground();
  await mongoose.disconnect();
  await replicaSet.stop();
});

test("switched off: nothing is texted, unless it's the explicit test message", async () => {
  process.env.SMS_ENABLED = "false";
  assert.equal(smsEnabled(), false);
  assert.deepEqual(await sendSms("0771234567", "Reminder"), { accepted: false, skipped: "disabled" });
  assert.equal(sent.length, 0);
  await sendSms("0771234567", "MediLink test message", { force: true });
  assert.equal(sent.length, 1);
});

test("switched off: a patient asking for an SMS sign-in code gets it by email", async () => {
  process.env.SMS_ENABLED = "false";
  await models.User.create({ name: "Pat", role: "patient", patientId: "12345678", email: "pat@example.test", mobile: "+94771234567" });
  const { res } = await invoke(auth.patientLogin, { body: { patientId: "12345678", channel: "sms" } });
  assert.equal(res.body.data.channel, "email");
  assert.equal(sent.length, 0);
});

test("switched on: the SMS sign-in code is texted", async () => {
  await models.User.create({ name: "Pat", role: "patient", patientId: "12345678", email: "pat@example.test", mobile: "+94771234567" });
  const { res } = await invoke(auth.patientLogin, { body: { patientId: "12345678", channel: "sms" } });
  assert.equal(res.body.data.channel, "sms");
  assert.equal(sent.length, 1);
});

test("switched off: a code for a new mobile number is refused clearly", async () => {
  process.env.SMS_ENABLED = "false";
  const user = await models.User.create({ name: "Pat", role: "patient", patientId: "12345678", email: "pat@example.test" });
  const { error } = await invoke(auth.patientContactOtp, { user, body: { field: "mobile", value: "+94779998888" } });
  assert.equal(error.code, "SMS_DISABLED");
});
