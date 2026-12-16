// Profile & security (S9): own profile update, per-session sign-out, account summary in /auth/me.
const assert = require("node:assert/strict");
const { after, before, beforeEach, test } = require("node:test");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

process.env.JWT_ACCESS_SECRET = "test-only-jwt-secret-with-at-least-32-characters";
process.env.JWT_REFRESH_SECRET = "test-only-refresh-secret-with-at-least-32-characters";

const models = require("../models");
const auditService = require("../services/auditService");
auditService.writeAudit = async () => {};
const { issueSession } = require("../services/tokenService");
const auth = require("../controllers/authController");

let replicaSet;
const req = (extra = {}) => ({ ip: "203.0.113.5", get: () => "account-security-test", body: {}, params: {}, query: {}, ...extra });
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

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ binary: { version: "8.2.6" }, replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_account_security" });
});
beforeEach(() => mongoose.connection.dropDatabase());
after(async () => {
  await mongoose.disconnect();
  await replicaSet.stop();
});

const superAdmin = () => models.User.create({
  role: "super_admin",
  name: "Root Admin",
  email: "root@example.test",
  mfaEnabled: true,
  backupCodeHashes: ["a", "b", "c"],
  lastLoginAt: new Date("2026-11-01T08:00:00Z"),
});

test("me reports two-step sign-in status, remaining backup codes and last sign-in", async () => {
  const user = await superAdmin();
  const { res } = await invoke(auth.me, req({ user }));
  assert.equal(res.body.data.mfaEnabled, true);
  assert.equal(res.body.data.backupCodesRemaining, 3);
  assert.ok(res.body.data.lastLoginAt);
});

test("staff can update their own name and phone, but a phone in use is refused", async () => {
  const user = await superAdmin();
  await models.User.create({ role: "doctor", name: "Other", email: "other@example.test", mobile: "+94771234567" });
  const ok = await invoke(auth.updateOwnProfile, req({ user, body: { name: "Root Administrator", mobile: "+94770000001" } }));
  assert.equal(ok.error, undefined);
  assert.equal(ok.res.body.data.name, "Root Administrator");

  const clash = await invoke(auth.updateOwnProfile, req({ user, body: { mobile: "+94771234567" } }));
  assert.equal(clash.error?.statusCode, 409);
  assert.equal(clash.error?.code, "MOBILE_IN_USE");
});

test("sessions list gives ids, and a user can sign out one of their own sessions only", async () => {
  const user = await superAdmin();
  const other = await models.User.create({ role: "doctor", name: "Doc", email: "doc@example.test" });
  const current = await issueSession(user, req());
  await issueSession(user, req({ ip: "198.51.100.1" }));
  const foreign = await issueSession(other, req());

  const auth1 = jwt.decode(current.accessToken);
  const listed = await invoke(auth.listSessions, req({ user, auth: auth1 }));
  const sessions = listed.res.body.data;
  assert.equal(sessions.length, 2);
  assert.equal(sessions.filter((s) => s.current).length, 1);
  const otherDevice = sessions.find((s) => !s.current);

  const revoked = await invoke(auth.revokeSession, req({ user, params: { id: String(otherDevice.id) } }));
  assert.equal(revoked.error, undefined);
  assert.equal((await invoke(auth.listSessions, req({ user, auth: auth1 }))).res.body.data.length, 1);

  const foreignSession = await models.LoginSession.findOne({ tokenId: jwt.decode(foreign.accessToken).sid });
  const blocked = await invoke(auth.revokeSession, req({ user, params: { id: String(foreignSession._id) } }));
  assert.equal(blocked.error?.statusCode, 404);
  assert.equal((await models.LoginSession.findById(foreignSession._id)).revokedAt, undefined);
});

test("doctor can update and clear their own biography via updateOwnProfile and read it via me", async () => {
  const clinic = await models.Clinic.create({ name: "Central Clinic", code: "CEN" });
  const user = await models.User.create({ role: "doctor", name: "Dr. Nimal", email: "nimal@example.test" });
  await models.Doctor.create({ userId: user._id, clinicId: clinic._id, biography: "Initial bio" });

  const updated = await invoke(auth.updateOwnProfile, req({ user, body: { biography: "Cardiologist with 12 years of experience." } }));
  assert.equal(updated.error, undefined);
  assert.equal(updated.res.body.data.doctor.biography, "Cardiologist with 12 years of experience.");

  const me1 = await invoke(auth.me, req({ user }));
  assert.equal(me1.res.body.data.doctor.biography, "Cardiologist with 12 years of experience.");

  const cleared = await invoke(auth.updateOwnProfile, req({ user, body: { biography: "" } }));
  assert.equal(cleared.error, undefined);

  const me2 = await invoke(auth.me, req({ user }));
  assert.equal(me2.res.body.data.doctor.biography, null);
});
