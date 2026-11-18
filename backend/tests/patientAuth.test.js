// Patient authentication screens: register (P1/P2), Patient ID resend, recovery (P2c),
// first sign-in flag and Complete profile (P3).
const assert = require("node:assert/strict");
const { after, before, beforeEach, test } = require("node:test");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

process.env.JWT_ACCESS_SECRET = "test-only-jwt-secret-with-at-least-32-characters";
process.env.JWT_REFRESH_SECRET = "test-only-refresh-secret-with-at-least-32-characters";

const models = require("../models");
const auditService = require("../services/auditService");
auditService.writeAudit = async () => {};
const { configureSmsProvider } = require("../services/smsService");
const { flushBackground } = require("../services/notificationService");
const auth = require("../controllers/authController");

let replicaSet;
const req = (body = {}, extra = {}) => ({ ip: "203.0.113.9", get: () => "patient-auth-test", body, params: {}, query: {}, ...extra });
const invoke = async (handler, request) => {
  let error;
  const res = {
    statusCode: undefined,
    body: undefined,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  await handler(request, res, (nextError) => { error = nextError; });
  return { res, error };
};

const sent = [];
before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ binary: { version: "8.2.6" }, replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_patient_auth" });
  configureSmsProvider(async ({ to, message }) => { sent.push({ to, message }); return { accepted: true }; });
});
beforeEach(async () => {
  await mongoose.connection.dropDatabase();
  sent.length = 0;
});
after(async () => {
  await flushBackground();
  await mongoose.disconnect();
  await replicaSet.stop();
});

const register = () => invoke(auth.patientRegister, req({
  name: "Nimali Perera",
  email: "nimali@example.test",
  nic: "199512345678",
  mobile: "+94771112223",
  dateOfBirth: new Date("1995-03-04"),
  gender: "female",
}));

test("registration returns the new Patient ID and starts the resend cooldown", async () => {
  const { res, error } = await register();
  assert.equal(error, undefined);
  assert.equal(res.statusCode, 201);
  assert.match(res.body.data.patientId, /^\d{8}$/);
  const stored = await models.User.findOne({ patientId: res.body.data.patientId });
  assert.equal(stored.gender, "female");

  const tooSoon = await invoke(auth.resendIssuedPatientId, req({ patientId: res.body.data.patientId }));
  assert.equal(tooSoon.error?.statusCode, 429);
  assert.equal(tooSoon.error?.code, "RESEND_COOLDOWN");
  assert.ok(tooSoon.error?.data.retryAfterSec > 0);
});

test("resend sends the ID once the cooldown has passed, and never reveals unknown IDs", async () => {
  const { res } = await register();
  const patientId = res.body.data.patientId;
  await models.User.updateOne({ patientId }, { $set: { patientIdLastSentAt: new Date(Date.now() - 10 * 60_000) } });
  await flushBackground();
  sent.length = 0;

  const resent = await invoke(auth.resendIssuedPatientId, req({ patientId }));
  assert.equal(resent.error, undefined);
  await flushBackground();
  assert.ok(sent.some((item) => item.message.includes(patientId)), "ID re-sent by SMS");

  const unknown = await invoke(auth.resendIssuedPatientId, req({ patientId: "00000000" }));
  assert.equal(unknown.error, undefined, "unknown IDs get the same answer");
});

test("first sign-in is flagged once, and recovery shows the Patient ID after the code", async () => {
  const { res } = await register();
  const patientId = res.body.data.patientId;
  await models.User.updateOne({ patientId }, { $set: { otpLastSentAt: null } });

  // Sign in twice: only the first is a first login.
  for (const expected of [true, false]) {
    await models.User.updateOne({ patientId }, { $unset: { otpLastSentAt: 1 } });
    await invoke(auth.patientLogin, req({ patientId, channel: "sms" }));
    await flushBackground();
    const code = sent.map((item) => /code is (\d{6})/.exec(item.message)?.[1]).filter(Boolean).pop();
    const verified = await invoke(auth.patientVerifyOtp, req({ patientId, otp: code }));
    assert.equal(verified.error, undefined);
    assert.equal(verified.res.body.data.firstLogin, expected);
  }

  await models.User.updateOne({ patientId }, { $unset: { otpLastSentAt: 1 } });
  const identity = { nic: "199512345678", dateOfBirth: new Date("1995-03-04"), channel: "sms" };
  await invoke(auth.resendPatientId, req(identity));
  await flushBackground();
  const code = sent.map((item) => /code is (\d{6})/.exec(item.message)?.[1]).filter(Boolean).pop();
  const recovered = await invoke(auth.recoverPatientId, req({ ...identity, otp: code }));
  assert.equal(recovered.error, undefined);
  assert.equal(recovered.res.body.data.patientId, patientId);
});

test("Complete profile saves P3 details and marks the profile complete", async () => {
  const clinic = await models.Clinic.create({ name: "Central", code: "CEN1" });
  const { res } = await register();
  const user = await models.User.findOne({ patientId: res.body.data.patientId });
  const saved = await invoke(auth.completePatientProfile, req({
    name: "Nimali Perera",
    address: "12 Lake Road",
    city: "Kandy",
    emergencyContact: { name: "Sunil Perera", phone: "+94770000000" },
    preferences: { clinicId: String(clinic._id), language: "sinhala", consultationType: "in_person", timeOfDay: "morning" },
    notificationChannel: "sms",
    medicalNotes: "Penicillin allergy",
  }, { user }));
  assert.equal(saved.error, undefined);
  assert.equal(saved.res.body.data.isProfileComplete, true);
  assert.equal(saved.res.body.data.city, "Kandy");
  assert.equal(saved.res.body.data.notificationPreferences.email, false);

  const profile = await invoke(auth.getPatientProfile, req({}, { user }));
  assert.equal(profile.res.body.data.preferences.language, "sinhala");
  assert.equal(profile.res.body.data.emergencyContact.name, "Sunil Perera");
});
