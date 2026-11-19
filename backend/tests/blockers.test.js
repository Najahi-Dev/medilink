// Regression tests for the integration blockers fixed together:
// refresh tokens (#1), client IP + per-account limits (#2, #8), non-blocking notifications (#3),
// doctor leave/blocks (#4), system-wide reception search (#5), rolling slot generation (#6), PayHere (#7).
const assert = require("node:assert/strict");
const { after, before, beforeEach, test } = require("node:test");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

process.env.JWT_ACCESS_SECRET = "test-only-jwt-secret-with-at-least-32-characters";
process.env.JWT_REFRESH_SECRET = "test-only-refresh-secret-with-at-least-32-characters";
process.env.PAYHERE_MERCHANT_ID = "1211149";
process.env.PAYHERE_MERCHANT_SECRET = "test-merchant-secret";
process.env.PAYHERE_RETURN_URL = "http://localhost:3000/patient/payments/return";
process.env.PAYHERE_CANCEL_URL = "http://localhost:3000/patient/payments/cancel";
process.env.PAYHERE_NOTIFY_URL = "http://localhost:5000/api/v1/payments/payhere/notify";

const models = require("../models");
const auditService = require("../services/auditService");
auditService.writeAudit = async () => {};
const { configureSmsProvider } = require("../services/smsService");
const notificationService = require("../services/notificationService");
const tokenService = require("../services/tokenService");
const { authenticate } = require("../middleware/auth");
const authController = require("../controllers/authController");
const appointmentController = require("../controllers/appointmentController");
const masterController = require("../controllers/masterController");
const workflowController = require("../controllers/workflowController");
const { ensureRollingSlotsForDoctor } = require("../services/slotService");
const payhere = require("../services/payhereService");
const app = require("../app");

let replicaSet;

const fakeReq = (overrides = {}) => ({
  ip: "203.0.113.7",
  get: (name) => (name.toLowerCase() === "user-agent" ? "blockers-test" : undefined),
  params: {},
  query: {},
  body: {},
  ...overrides,
});

const invoke = async (handler, req) => {
  let error;
  const res = {
    statusCode: undefined,
    body: undefined,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  await handler(req, res, (nextError) => { error = nextError; });
  return { res, error };
};

const makeClinic = (overrides = {}) => models.Clinic.create({
  name: "Blocker Clinic",
  code: `B${new mongoose.Types.ObjectId().toString().slice(-6)}`,
  timezone: "Asia/Colombo",
  ...overrides,
});

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ binary: { version: "8.2.6" }, replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_blockers" });
});

beforeEach(async () => {
  await mongoose.connection.dropDatabase();
  await models.TimeSlot.syncIndexes();
  configureSmsProvider(async () => ({ accepted: true }));
});

after(async () => {
  await notificationService.flushBackground();
  await mongoose.disconnect();
  await replicaSet.stop();
});

// ---------- #1 refresh tokens ----------

test("#1 refresh rotates the token, and replaying an old refresh token revokes the session", async () => {
  const user = await models.User.create({ name: "Staff", role: "receptionist", email: "r@example.test" });
  const first = await tokenService.issueSession(user, fakeReq(), { rememberMe: true });
  assert.ok(first.accessToken && first.refreshToken);
  const lifetimeDays = (first.refreshTokenExpiresAt - Date.now()) / 86_400_000;
  assert.ok(lifetimeDays > 29 && lifetimeDays <= 30, "remember me gives a 30-day refresh token");

  const rotated = await tokenService.rotateSession(first.refreshToken, fakeReq());
  assert.notEqual(rotated.tokens.refreshToken, first.refreshToken);

  // Old refresh token replayed → 401 and the session (including the new token) is dead.
  await assert.rejects(tokenService.rotateSession(first.refreshToken, fakeReq()), { statusCode: 401, code: "SESSION_EXPIRED" });
  await assert.rejects(tokenService.rotateSession(rotated.tokens.refreshToken, fakeReq()), { statusCode: 401 });
  const session = await models.LoginSession.findOne({ userId: user._id });
  assert.ok(session.revokedAt, "session revoked after reuse");
});

test("#1 authenticate accepts access tokens only (not MFA challenge tokens) and honours logout", async () => {
  const user = await models.User.create({ name: "Staff", role: "doctor", email: "d@example.test" });
  const { accessToken } = await tokenService.issueSession(user, fakeReq());
  const ok = await invoke(authenticate, fakeReq({ get: (h) => (h.toLowerCase() === "authorization" ? `Bearer ${accessToken}` : undefined) }));
  assert.equal(ok.error, undefined);

  const challenge = jwt.sign({ sub: String(user._id), purpose: "mfa_challenge", sv: 0, jti: "x" }, process.env.JWT_ACCESS_SECRET);
  const rejected = await invoke(authenticate, fakeReq({ get: (h) => (h.toLowerCase() === "authorization" ? `Bearer ${challenge}` : undefined) }));
  assert.equal(rejected.error?.statusCode, 401);

  const claims = jwt.decode(accessToken);
  await invoke(authController.logout, fakeReq({ user, auth: claims }));
  const afterLogout = await invoke(authenticate, fakeReq({ get: (h) => (h.toLowerCase() === "authorization" ? `Bearer ${accessToken}` : undefined) }));
  assert.equal(afterLogout.error?.statusCode, 401);
});

// ---------- #2 client IP ----------

test("#2 the API trusts the loopback proxy so req.ip is the forwarded client IP", async () => {
  assert.equal(app.get("trust proxy"), "loopback");
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/api/v1/auth/staff/login`;
    let last;
    for (let i = 0; i < 11; i += 1) {
      last = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": `198.51.100.${i}` },
        body: JSON.stringify({ email: "same@example.test", password: "wrong-password" }),
      });
    }
    // Different client IPs, same account: the per-account limit (10 / 15 min) still applies.
    assert.equal(last.status, 429);
    assert.equal((await last.json()).code, "RATE_LIMITED");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

// ---------- #8 OTP never locks the account ----------

test("#8 too many wrong patient codes invalidate the code but do not lock the account", async () => {
  const patient = await models.User.create({ name: "Pat", role: "patient", email: "p@example.test", mobile: "+94770000001", nic: "901234567V" });
  await invoke(authController.patientLogin, fakeReq({ body: { patientId: patient.patientId, channel: "email" } }));
  let last;
  for (let i = 0; i < 6; i += 1) {
    last = await invoke(authController.patientVerifyOtp, fakeReq({ body: { patientId: patient.patientId, otp: "000000" } }));
  }
  assert.equal(last.error?.statusCode, 400);
  const fresh = await models.User.findById(patient._id);
  assert.ok(!fresh.lockUntil || fresh.lockUntil <= new Date(), "account must not be locked");
});

// ---------- #3 notifications ----------

test("#3 a failing SMS provider does not fail the request that triggered the notification", async () => {
  configureSmsProvider(async () => { throw new Error("SMS gateway down"); });
  const user = await models.User.create({ name: "Pat", role: "patient", mobile: "+94770000002" });
  const notification = await notificationService.notifyUser(user, { type: "t", title: "Title", body: "Body" });
  assert.ok(notification, "in-app notification stored");
  await notificationService.flushBackground();
  assert.equal(await models.Notification.countDocuments({ userId: user._id }), 1);
});

// ---------- #4 doctor leave / block ----------

const doctorWithSlot = async () => {
  const clinic = await makeClinic();
  const doctorUser = await models.User.create({ name: "Doc", role: "doctor", email: `doc${Date.now()}@example.test` });
  const doctor = await models.Doctor.create({ userId: doctorUser._id, clinicId: clinic._id });
  const startsAt = new Date(Date.now() + 3 * 86_400_000);
  const free = await models.TimeSlot.create({ doctorId: doctor._id, clinicId: clinic._id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * 60_000) });
  return { clinic, doctorUser, doctor, free, startsAt };
};

test("#4 a doctor's leave closes free slots so patients can no longer book them", async () => {
  const { clinic, doctorUser, doctor, free, startsAt } = await doctorWithSlot();
  const result = await invoke(appointmentController.saveAvailability, fakeReq({
    user: doctorUser,
    clinicId: clinic._id,
    body: { doctorId: String(doctor._id), type: "leave", startAt: new Date(startsAt.getTime() - 3_600_000).toISOString(), endAt: new Date(startsAt.getTime() + 3_600_000).toISOString(), reason: "Conference" },
  }));
  assert.equal(result.error, undefined);
  assert.equal(result.res.statusCode, 201);
  assert.equal((await models.TimeSlot.findById(free._id)).status, "blocked");
});

test("#4 blocking time that has bookings returns a 409 conflict list unless the doctor chooses to notify", async () => {
  const { clinic, doctorUser, doctor, startsAt } = await doctorWithSlot();
  const patient = await models.User.create({ name: "Affected Patient", role: "patient", mobile: "+94770000003" });
  await models.Appointment.create({ clinicId: clinic._id, doctorId: doctor._id, patientId: patient._id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * 60_000), status: "confirmed" });
  const range = { doctorId: String(doctor._id), startAt: new Date(startsAt.getTime() - 60_000).toISOString(), endAt: new Date(startsAt.getTime() + 3_600_000).toISOString() };

  const conflict = await invoke(appointmentController.blockDoctorTime, fakeReq({ user: doctorUser, clinicId: clinic._id, body: range }));
  assert.equal(conflict.error?.statusCode, 409);
  assert.equal(conflict.error?.code, "SCHEDULE_CONFLICT");
  assert.equal(conflict.error?.data.affectedAppointments[0].patient.name, "Affected Patient");
  assert.equal(await models.DoctorAvailability.countDocuments(), 0);

  const blocked = await invoke(appointmentController.blockDoctorTime, fakeReq({ user: doctorUser, clinicId: clinic._id, body: { ...range, action: "block_notify" } }));
  assert.equal(blocked.error, undefined);
  assert.equal(blocked.res.statusCode, 201);
  assert.equal(await models.Notification.countDocuments({ userId: patient._id, type: "appointment.schedule_conflict" }), 1);
});

// ---------- #5 reception search ----------

test("#5 reception finds an online-registered patient by exact Patient ID, with masked contacts", async () => {
  const clinic = await makeClinic();
  const receptionist = await models.User.create({ name: "Rec", role: "receptionist", email: "rec@example.test" });
  const online = await models.User.create({ name: "Online Only", role: "patient", email: "online@example.test", mobile: "+94771234567", nic: "199012345678" });

  const partial = await invoke(masterController.searchPatients, fakeReq({ user: receptionist, clinicId: clinic._id, query: { search: "Online" } }));
  assert.equal(partial.res.body.data.items.length, 1, "a name finds patients elsewhere in MediLink");
  assert.equal(partial.res.body.data.items[0].linkedToClinic, false);
  assert.notEqual(partial.res.body.data.items[0].email, "online@example.test", "masked until the desk confirms identity");

  const exact = await invoke(masterController.searchPatients, fakeReq({ user: receptionist, clinicId: clinic._id, query: { search: online.patientId } }));
  const [hit] = exact.res.body.data.items;
  assert.equal(String(hit._id), String(online._id));
  assert.equal(hit.linkedToClinic, false);
  assert.match(hit.mobile, /^\*+4567$/);
  assert.notEqual(hit.email, "online@example.test");
});

// ---------- #6 rolling slots ----------

test("#6 weekly availability produces bookable slots without a manual admin step", async () => {
  const clinic = await makeClinic();
  const doctorUser = await models.User.create({ name: "Doc", role: "doctor", email: "slots@example.test" });
  const doctor = await models.Doctor.create({ userId: doctorUser._id, clinicId: clinic._id, consultationDurationMinutes: 30 });
  for (let day = 0; day < 7; day += 1) {
    await models.DoctorAvailability.create({ doctorId: doctor._id, clinicId: clinic._id, type: "weekly", dayOfWeek: day, startTime: "09:00", endTime: "11:00" });
  }
  const created = await ensureRollingSlotsForDoctor(doctor.toObject());
  assert.ok(created >= 4 * 25, `expected a month of slots, got ${created}`);
  assert.equal(await ensureRollingSlotsForDoctor(doctor.toObject()), 0, "generation is idempotent");
});

// ---------- #7 PayHere ----------

test("#7 PayHere checkout hash and notify signature follow the PayHere formula", () => {
  const md5 = payhere.md5Upper;
  // merchant_id + order_id ("ORDER1") + amount ("1000.00") + currency + UPPER(MD5(secret))
  const expectedHash = md5(`1211149${"ORDER1"}${"1000.00"}LKR${md5("test-merchant-secret")}`);
  assert.equal(payhere.checkoutHash({ merchantId: "1211149", merchantSecret: "test-merchant-secret" }, "ORDER1", 1000, "LKR"), expectedHash);

  const body = { merchant_id: "1211149", order_id: "ORDER1", payhere_amount: "1000.00", payhere_currency: "LKR", status_code: "2" };
  body.md5sig = md5(`${body.merchant_id}${body.order_id}${body.payhere_amount}${body.payhere_currency}${body.status_code}${md5("test-merchant-secret")}`);
  assert.equal(payhere.verifyNotification(body).statusCode, 2);
  assert.throws(() => payhere.verifyNotification({ ...body, status_code: "-2" }), { code: "PAYHERE_INVALID_SIGNATURE" });
});

test("#7 a signed PayHere notification marks the patient's payment as paid", async () => {
  const clinic = await makeClinic({ address: "1 Main Street" });
  const service = await models.Service.create({ clinicId: clinic._id, name: "Consultation", durationMinutes: 30, price: 2500 });
  const patient = await models.User.create({ name: "Pay Ing", role: "patient", email: "pay@example.test", mobile: "+94770000009" });
  const doctorUser = await models.User.create({ name: "Doc", role: "doctor", email: "paydoc@example.test" });
  const doctor = await models.Doctor.create({ userId: doctorUser._id, clinicId: clinic._id });
  const startsAt = new Date(Date.now() + 86_400_000);
  const appointment = await models.Appointment.create({ clinicId: clinic._id, doctorId: doctor._id, patientId: patient._id, serviceId: service._id, startsAt, endsAt: startsAt, status: "confirmed" });

  const checkout = await invoke(workflowController.payhereCheckout, fakeReq({ user: patient, body: { appointmentId: String(appointment._id) } }));
  assert.equal(checkout.error, undefined);
  const { fields, checkoutUrl } = checkout.res.body.data;
  assert.equal(checkoutUrl, "https://sandbox.payhere.lk/pay/checkout");
  assert.equal(fields.amount, "2500.00");

  const md5 = payhere.md5Upper;
  const notify = { merchant_id: fields.merchant_id, order_id: fields.order_id, payment_id: "320025", payhere_amount: "2500.00", payhere_currency: "LKR", status_code: "2", method: "VISA" };
  notify.md5sig = md5(`${notify.merchant_id}${notify.order_id}${notify.payhere_amount}${notify.payhere_currency}${notify.status_code}${md5("test-merchant-secret")}`);
  const result = await invoke(workflowController.payhereNotify, fakeReq({ body: notify }));
  assert.equal(result.error, undefined);
  const payment = await models.Payment.findOne({ appointmentId: appointment._id });
  assert.equal(payment.status, "paid");
  assert.equal(payment.gatewayPaymentId, "320025");

  const tampered = await invoke(workflowController.payhereNotify, fakeReq({ body: { ...notify, payhere_amount: "1.00" } }));
  assert.equal(tampered.error?.statusCode, 401);
});
