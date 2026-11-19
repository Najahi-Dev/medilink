// Clinic admin accounts (S4): create (duplicates, dev temporary password), list, reassign, reset.
const assert = require("node:assert/strict");
const { after, before, beforeEach, test } = require("node:test");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

process.env.JWT_ACCESS_SECRET = "test-only-jwt-secret-with-at-least-32-characters";
process.env.JWT_REFRESH_SECRET = "test-only-refresh-secret-with-at-least-32-characters";

const models = require("../models");
const auditService = require("../services/auditService");
auditService.writeAudit = async () => {};
const master = require("../controllers/masterController");

let replicaSet;
const superAdmin = { _id: new mongoose.Types.ObjectId(), role: "super_admin" };
const req = (extra = {}) => ({ ip: "203.0.113.2", get: () => "clinic-admins-test", body: {}, params: {}, query: {}, user: superAdmin, ...extra });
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
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_clinic_admins" });
});
beforeEach(() => mongoose.connection.dropDatabase());
after(async () => {
  await mongoose.disconnect();
  await replicaSet.stop();
});

const twoClinics = () => models.Clinic.create([
  { name: "Central Clinic", code: "CEN" },
  { name: "Kandy Branch", code: "KDY" },
]);

test("create returns the temporary password outside production and refuses duplicate emails", async () => {
  const [central] = await twoClinics();
  const body = { name: "Asha Admin", email: "asha@example.test", mobile: "+94771110000", nic: "199012345678", clinicId: String(central._id) };
  const created = await invoke(master.createClinicAdmin, req({ body }));
  assert.equal(created.error, undefined);
  assert.equal(created.res.statusCode, 201);
  assert.match(created.res.body.data.temporaryPassword, /.{8,}/);
  const stored = await models.User.findOne({ email: "asha@example.test" });
  assert.equal(stored.mustChangePassword, true);
  assert.equal(stored.nic, "199012345678");

  const dup = await invoke(master.createClinicAdmin, req({ body: { ...body, mobile: undefined, nic: undefined } }));
  assert.equal(dup.error?.statusCode, 409);
  assert.equal(dup.error?.code, "EMAIL_IN_USE");
});

test("list shows each admin's clinic, filters by clinic, and returns the active clinics", async () => {
  const [central, kandy] = await twoClinics();
  await invoke(master.createClinicAdmin, req({ body: { name: "Asha", email: "asha@example.test", clinicId: String(central._id) } }));
  await invoke(master.createClinicAdmin, req({ body: { name: "Bimal", email: "bimal@example.test", clinicId: String(kandy._id) } }));

  const all = await invoke(master.listClinicAdmins, req());
  assert.equal(all.res.body.data.items.length, 2);
  assert.equal(all.res.body.data.items.find((item) => item.name === "Bimal").clinic.code, "KDY");
  assert.equal(all.res.body.data.filters.clinics.length, 2);

  const kandyOnly = await invoke(master.listClinicAdmins, req({ query: { clinicId: String(kandy._id) } }));
  assert.deepEqual(kandyOnly.res.body.data.items.map((item) => item.name), ["Bimal"]);
});

test("reassign moves the admin to the new clinic and ends their sessions", async () => {
  const [central, kandy] = await twoClinics();
  const created = await invoke(master.createClinicAdmin, req({ body: { name: "Asha", email: "asha@example.test", clinicId: String(central._id) } }));
  const userId = String(created.res.body.data.user._id);

  const moved = await invoke(master.reassignClinicAdmin, req({ params: { id: userId }, body: { clinicId: String(kandy._id) } }));
  assert.equal(moved.error, undefined);
  assert.equal(moved.res.body.data.clinic.code, "KDY");
  const active = await models.ClinicStaff.find({ userId, isActive: true });
  assert.deepEqual(active.map((m) => String(m.clinicId)), [String(kandy._id)]);

  const again = await invoke(master.reassignClinicAdmin, req({ params: { id: userId }, body: { clinicId: String(kandy._id) } }));
  assert.equal(again.error?.code, "SAME_CLINIC");
});

test("reset password issues a new temporary password and forces a change", async () => {
  const [central] = await twoClinics();
  const created = await invoke(master.createClinicAdmin, req({ body: { name: "Asha", email: "asha@example.test", clinicId: String(central._id) } }));
  await models.User.updateOne({ email: "asha@example.test" }, { $set: { mustChangePassword: false } });
  const reset = await invoke(master.resetUserPassword, req({ params: { id: String(created.res.body.data.user._id) } }));
  assert.equal(reset.error, undefined);
  assert.ok(reset.res.body.data.temporaryPassword);
  assert.equal((await models.User.findOne({ email: "asha@example.test" })).mustChangePassword, true);
});
