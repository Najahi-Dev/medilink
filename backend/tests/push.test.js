// Browser push: complaint/inquiry replies go by push (never SMS); templates (system, then clinic
// override); on/off switches; dead subscriptions are dropped.
const assert = require("node:assert/strict");
const { after, afterEach, before, test } = require("node:test");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

const webpush = require("web-push");
const pushed = [];
let failWith = null;
webpush.sendNotification = async (sub, payload) => {
  if (failWith) {
    const error = new Error("gone");
    error.statusCode = failWith;
    throw error;
  }
  pushed.push({ endpoint: sub.endpoint, ...JSON.parse(payload) });
  return { statusCode: 201 };
};

const M = require("../models");
const auditService = require("../services/auditService");
auditService.writeAudit = async () => {};
const { configureSmsProvider } = require("../services/smsService");
const texts = [];
configureSmsProvider(async (m) => {
  texts.push(m);
  return { accepted: true };
});
const { notifyUser, flushBackground } = require("../services/notificationService");
const push = require("../services/pushService");

let replicaSet;
before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ binary: { version: "8.2.6" }, replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_push" });
});
afterEach(async () => {
  pushed.length = 0;
  texts.length = 0;
  failWith = null;
  await mongoose.connection.dropDatabase();
});
after(async () => {
  await flushBackground();
  await mongoose.disconnect();
  await replicaSet.stop();
});

async function patientWithDevice() {
  const clinic = await M.Clinic.create({ name: "Central Clinic", code: "CEN" });
  const user = await M.User.create({ role: "patient", name: "Nadeesha Perera", mobile: "+94771234567", clinicIds: [clinic._id] });
  await M.PushSubscription.create({ userId: user._id, endpoint: "https://push.example.test/abc", keys: { p256dh: "p".repeat(40), auth: "a".repeat(16) } });
  return { clinic, user };
}

test("a complaint/inquiry reply goes by browser push and never by SMS", async () => {
  const { clinic, user } = await patientWithDevice();
  await notifyUser(user, { type: "support.reply", title: "The clinic replied to your request", body: "Parking (T-1)", data: { clinicId: clinic._id, url: "/patient/support/1" } }, { sms: false });
  await flushBackground();
  assert.equal(texts.length, 0);
  assert.equal(pushed.length, 1);
  assert.deepEqual({ title: pushed[0].title, body: pushed[0].body, url: pushed[0].url }, { title: "The clinic replied to your request", body: "Parking (T-1)", url: "/patient/support/1" });

  // Other notifications still text as before.
  await notifyUser(user, { type: "appointment.booked", title: "Booked", body: "Fri 9:30", data: { clinicId: clinic._id } });
  await flushBackground();
  assert.equal(texts.length, 1);
});

test("templates: the system version, then the clinic's, with placeholders", async () => {
  const { clinic, user } = await patientWithDevice();
  await push.writeConfig(null, push.cleanConfig({ types: { "support.reply": { title: "{app}: {title}", body: "Hi {firstName}, {body}" }, "made.up": { title: "x" } } }));
  await notifyUser(user, { type: "support.reply", title: "New reply", body: "Parking", data: { clinicId: clinic._id } }, { sms: false });
  await flushBackground();
  assert.deepEqual([pushed[0].title, pushed[0].body], ["MediLink: New reply", "Hi Nadeesha, Parking"]);
  assert.equal((await push.readConfig(null)).types["made.up"], undefined);

  await push.writeConfig(clinic._id, push.cleanConfig({ types: { "support.reply": { title: "{clinic} replied" } } }));
  await notifyUser(user, { type: "support.reply", title: "New reply", body: "Parking", data: { clinicId: clinic._id } }, { sms: false });
  await flushBackground();
  assert.deepEqual([pushed[1].title, pushed[1].body], ["Central Clinic replied", "Hi Nadeesha, Parking"]);
});

test("switches: system off, clinic off, or the type off means no push", async () => {
  const { clinic, user } = await patientWithDevice();
  const send = async () => {
    await notifyUser(user, { type: "support.reply", title: "t", body: "b", data: { clinicId: clinic._id } }, { sms: false });
    await flushBackground();
  };
  await push.writeConfig(null, { enabled: false, types: {} });
  await send();
  await push.writeConfig(null, { types: {} });
  await push.writeConfig(clinic._id, { enabled: false, types: {} });
  await send();
  await push.writeConfig(clinic._id, { types: { "support.reply": { enabled: false } } });
  await send();
  assert.equal(pushed.length, 0);
  await push.writeConfig(clinic._id, { types: {} });
  await send();
  assert.equal(pushed.length, 1);
});

test("a subscription the browser dropped (410) is forgotten", async () => {
  const { user } = await patientWithDevice();
  failWith = 410;
  await notifyUser(user, { type: "announcement", title: "t", body: "b" }, { sms: false });
  await flushBackground();
  assert.equal(await M.PushSubscription.countDocuments(), 0);
});
