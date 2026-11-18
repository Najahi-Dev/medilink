// Users & roles (S5): list filters, detail, role change, and the deactivated-account sign-in message.
const assert = require("node:assert/strict");
const { after, before, beforeEach, test } = require("node:test");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

process.env.JWT_ACCESS_SECRET = "test-only-jwt-secret-with-at-least-32-characters";
process.env.JWT_REFRESH_SECRET = "test-only-refresh-secret-with-at-least-32-characters";

const models = require("../models");
const auditService = require("../services/auditService");
auditService.writeAudit = async () => {};
const master = require("../controllers/masterController");
const auth = require("../controllers/authController");

let replicaSet;
const superAdmin = { _id: new mongoose.Types.ObjectId(), role: "super_admin" };
const req = (extra = {}) => ({ ip: "203.0.113.3", get: () => "users-test", headers: {}, body: {}, params: {}, query: {}, user: superAdmin, ...extra });
const invoke = async (handler, request) => {
  let error;
  const res = {
    statusCode: undefined,
    body: undefined,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    cookie() { return this; },
  };
  await handler(request, res, (nextError) => { error = nextError; });
  return { res, error };
};

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ binary: { version: "8.2.6" }, replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_users" });
});
beforeEach(() => mongoose.connection.dropDatabase());
after(async () => {
  await mongoose.disconnect();
  await replicaSet.stop();
});

async function seed() {
  const [central, kandy] = await models.Clinic.create([
    { name: "Central Clinic", code: "CEN" },
    { name: "Kandy Branch", code: "KDY" },
  ]);
  const [reception, patient] = await models.User.create([
    { name: "Ravi Reception", email: "ravi@example.test", mobile: "+94771110001", role: "receptionist", lastLoginAt: new Date("2026-11-01T08:00:00Z") },
    { name: "Pat Patient", mobile: "+94771110002", role: "patient", clinicIds: [kandy._id] },
  ]);
  await models.ClinicStaff.create({ userId: reception._id, clinicId: central._id, role: "receptionist", isActive: true });
  return { central, kandy, reception, patient };
}

test("list shows clinic and last sign-in, and filters by clinic, role and search", async () => {
  const { central, kandy, patient } = await seed();
  const all = await invoke(master.listUsers, req());
  assert.equal(all.error, undefined);
  const ravi = all.res.body.data.items.find((u) => u.name === "Ravi Reception");
  assert.equal(ravi.clinic.code, "CEN");
  assert.ok(ravi.lastLoginAt);
  assert.equal(all.res.body.data.items.find((u) => u.role === "patient").clinic.code, "KDY", "patients show their registered clinic");
  assert.equal(all.res.body.data.filters.clinics.length, 2);

  const centralOnly = await invoke(master.listUsers, req({ query: { clinicId: String(central._id) } }));
  assert.deepEqual(centralOnly.res.body.data.items.map((u) => u.name), ["Ravi Reception"]);
  const kandyOnly = await invoke(master.listUsers, req({ query: { clinicId: String(kandy._id) } }));
  assert.deepEqual(kandyOnly.res.body.data.items.map((u) => u.name), ["Pat Patient"]);

  const byRole = await invoke(master.listUsers, req({ query: { role: "patient" } }));
  assert.equal(byRole.res.body.data.items.length, 1);
  const byId = await invoke(master.listUsers, req({ query: { search: patient.patientId } }));
  assert.deepEqual(byId.res.body.data.items.map((u) => u.name), ["Pat Patient"], "search matches the Patient ID");
});

test("detail lists clinic memberships and open sessions", async () => {
  const { reception } = await seed();
  await models.LoginSession.create({ userId: reception._id, tokenId: "sid-1", expiresAt: new Date(Date.now() + 3600_000) });
  const detail = await invoke(master.getUserDetail, req({ params: { id: String(reception._id) } }));
  assert.equal(detail.error, undefined);
  const data = detail.res.body.data;
  assert.equal(data.activeSessions, 1);
  assert.equal(data.clinics[0].code, "CEN");
  assert.equal(data.clinics[0].role, "receptionist");
  assert.equal(data.doctor, null);
});

test("role change returns a dev temporary password and refuses no-op or inactive changes", async () => {
  const { central, kandy, reception } = await seed();
  const same = await invoke(master.changeRole, req({ params: { id: String(reception._id) }, body: { role: "receptionist", clinicId: String(central._id) } }));
  assert.equal(same.error?.code, "SAME_ROLE");

  const changed = await invoke(master.changeRole, req({ params: { id: String(reception._id) }, body: { role: "clinic_admin", clinicId: String(kandy._id) } }));
  assert.equal(changed.error, undefined);
  assert.equal(changed.res.body.data.user.role, "clinic_admin");
  assert.match(changed.res.body.data.temporaryPassword, /.{8,}/);
  const membership = await models.ClinicStaff.findOne({ userId: reception._id, isActive: true });
  assert.equal(String(membership.clinicId), String(kandy._id));

  const doctor = await invoke(master.changeRole, req({ params: { id: String(reception._id) }, body: { role: "doctor", clinicId: String(kandy._id) } }));
  assert.equal(doctor.error?.code, "DOCTOR_PROFILE_REQUIRED");

  await models.User.updateOne({ _id: reception._id }, { isActive: false });
  const inactive = await invoke(master.changeRole, req({ params: { id: String(reception._id) }, body: { role: "receptionist", clinicId: String(kandy._id) } }));
  assert.equal(inactive.error?.code, "ACCOUNT_INACTIVE");
});

test("a deactivated account gets its own sign-in message, but only with the right password", async () => {
  await models.User.create({ name: "Old Staff", email: "old@example.test", role: "receptionist", isActive: false, passwordHash: await bcrypt.hash("Right#Pass1", 4) });
  const wrong = await invoke(auth.staffLogin, req({ user: undefined, body: { email: "old@example.test", password: "Wrong#Pass1" } }));
  assert.equal(wrong.error?.statusCode, 401);
  assert.equal(wrong.error?.message, "Invalid credentials");
  const right = await invoke(auth.staffLogin, req({ user: undefined, body: { email: "old@example.test", password: "Right#Pass1" } }));
  assert.equal(right.error?.statusCode, 403);
  assert.equal(right.error?.code, "ACCOUNT_INACTIVE");
});

test("change clinic: moves reception staff, and a doctor only after their bookings are cancelled", async () => {
  const [central, kandy, closed] = await models.Clinic.create([
    { name: "Central Clinic", code: "CEN2" }, { name: "Kandy Clinic", code: "KAN2" }, { name: "Closed", code: "CLO2", isActive: false },
  ]);
  const [desk, docUser, patient] = await models.User.create([
    { name: "Desk", email: "desk2@example.test", role: "receptionist", clinicIds: [central._id] },
    { name: "Doc", email: "doc2@example.test", role: "doctor", clinicIds: [central._id] },
    { name: "Pat", mobile: "+94770000002", role: "patient" },
  ]);
  await models.ClinicStaff.create([
    { userId: desk._id, clinicId: central._id, role: "receptionist" },
    { userId: docUser._id, clinicId: central._id, role: "doctor" },
  ]);
  const doctor = await models.Doctor.create({ userId: docUser._id, clinicId: central._id, serviceIds: [new mongoose.Types.ObjectId()] });
  await models.DoctorAvailability.create({ doctorId: doctor._id, clinicId: central._id, type: "weekly", dayOfWeek: 1, startTime: "09:00", endTime: "12:00" });
  const future = new Date(Date.now() + 3 * 86_400_000);
  const slot = await models.TimeSlot.create({ doctorId: doctor._id, clinicId: central._id, startsAt: future, endsAt: new Date(future.getTime() + 1_800_000), status: "booked" });
  await models.TimeSlot.create({ doctorId: doctor._id, clinicId: central._id, startsAt: new Date(future.getTime() + 3_600_000), endsAt: new Date(future.getTime() + 5_400_000) });
  await models.Appointment.create({ patientId: patient._id, doctorId: doctor._id, clinicId: central._id, timeSlotId: slot._id, startsAt: future, status: "confirmed" });

  const call = (id, body) => invoke(master.changeUserClinic, req({ params: { id: String(id) }, body }));

  assert.equal((await call(desk._id, { clinicId: String(central._id) })).error.code, "SAME_CLINIC");
  assert.equal((await call(desk._id, { clinicId: String(closed._id) })).error.code, "CLINIC_INACTIVE");
  const moved = await call(desk._id, { clinicId: String(kandy._id) });
  assert.equal(moved.res.body.data.clinic.code, "KAN2");
  const deskMemberships = await models.ClinicStaff.find({ userId: desk._id }).lean();
  assert.deepEqual(deskMemberships.filter((m) => m.isActive).map((m) => String(m.clinicId)), [String(kandy._id)]);

  const blocked = await call(docUser._id, { clinicId: String(kandy._id) });
  assert.equal(blocked.res.statusCode, 409);
  assert.equal(blocked.res.body.data.upcomingAppointments, 1);
  assert.equal(String((await models.Doctor.findById(doctor._id)).clinicId), String(central._id), "nothing changes until the bookings are resolved");

  const done = await call(docUser._id, { clinicId: String(kandy._id), strategy: "cancel" });
  assert.equal(done.error, undefined);
  assert.equal(done.res.body.data.cancelledAppointments, 1);
  const after = await models.Doctor.findById(doctor._id).lean();
  assert.equal(String(after.clinicId), String(kandy._id));
  assert.deepEqual(after.serviceIds, []);
  assert.equal(await models.DoctorAvailability.countDocuments({ doctorId: doctor._id, isActive: true }), 0);
  assert.equal(await models.TimeSlot.countDocuments({ doctorId: doctor._id, status: "available" }), 0);
  assert.equal((await models.Appointment.findOne({ doctorId: doctor._id })).status, "cancelled");

  assert.equal((await call(patient._id, { clinicId: String(kandy._id) })).error.code, "NOT_CLINIC_STAFF");
});
