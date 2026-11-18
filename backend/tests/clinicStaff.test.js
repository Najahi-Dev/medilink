// CA-3 doctors and CA-4 reception staff: clinic-scoped lists, create, edit, reset, sign-out, deactivate.
const assert = require("node:assert/strict");
const { after, before, beforeEach, test } = require("node:test");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

process.env.NODE_ENV = "test";
const models = require("../models");
const auditService = require("../services/auditService");
auditService.writeAudit = async () => {};
const staff = require("../controllers/clinicStaffController");

let replicaSet;
const invoke = async (handler, req) => {
  let error;
  const res = { statusCode: undefined, body: undefined, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
  await handler({ ip: "127.0.0.1", get: () => "test", headers: {}, params: {}, query: {}, body: {}, method: "GET", ...req }, res, (e) => { error = e; });
  return { res, error };
};

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ binary: { version: "8.2.6" }, replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_clinic_staff" });
});
beforeEach(() => mongoose.connection.dropDatabase());
after(async () => {
  await mongoose.disconnect();
  await replicaSet.stop();
});

const seed = async () => {
  const [clinic, other] = await models.Clinic.create([{ name: "Central", code: "CEN" }, { name: "Kandy", code: "KAN" }]);
  const [admin, desk, otherDesk] = await models.User.create([
    { name: "Ada Admin", email: "ada@example.test", role: "clinic_admin", lastLoginAt: new Date() },
    { name: "Desk One", email: "desk@example.test", role: "receptionist", mobile: "+94770000010", lastLoginAt: new Date() },
    { name: "Other Desk", email: "odesk@example.test", role: "receptionist" },
  ]);
  await models.ClinicStaff.create([
    { userId: admin._id, clinicId: clinic._id, role: "clinic_admin" },
    { userId: desk._id, clinicId: clinic._id, role: "receptionist" },
    { userId: otherDesk._id, clinicId: other._id, role: "receptionist" },
  ]);
  const [cardio] = await models.Specialization.create([{ name: "Cardiology" }]);
  const [consult] = await models.Service.create([{ clinicId: clinic._id, name: "Consultation", durationMinutes: 15 }]);
  const [kandyService] = await models.Service.create([{ clinicId: other._id, name: "Kandy only", durationMinutes: 15 }]);
  return { clinic, other, admin, desk, otherDesk, cardio, consult, kandyService };
};
const as = (s, extra) => ({ user: s.admin, clinicId: s.clinic._id, ...extra });

test("add a doctor with profile details, see them listed and in detail, then edit", async () => {
  const s = await seed();
  const bad = await invoke(staff.createDoctor, as(s, { method: "POST", body: { name: "Dr X", email: "x@example.test", serviceIds: [String(s.kandyService._id)] } }));
  assert.equal(bad.error.code, "UNKNOWN_SERVICE");

  const created = await invoke(staff.createDoctor, as(s, {
    method: "POST",
    body: {
      name: "Dr Nimal Perera", email: "nimal@example.test", mobile: "+94771112222",
      specializations: [String(s.cardio._id)], serviceIds: [String(s.consult._id)], consultationTypes: ["in_person", "online"],
      consultationDurationMinutes: 20, qualifications: "MBBS, MD", registrationNumber: "SLMC 12345", experienceYears: 12, languages: ["Sinhala", "English", "English"],
    },
  }));
  assert.equal(created.res.statusCode, 201);
  assert.ok(created.res.body.data.temporaryPassword, "returned outside production");
  const doctorId = String(created.res.body.data.id);

  const list = await invoke(staff.listDoctors, as(s));
  const row = list.res.body.data.items[0];
  assert.equal(row.name, "Dr Nimal Perera");
  assert.equal(row.state, "invited", "not signed in yet");
  assert.deepEqual(row.specializations.map((x) => x.name), ["Cardiology"]);
  assert.deepEqual(row.languages, ["Sinhala", "English"]);
  assert.equal(row.offersAllServices, false);
  assert.deepEqual(list.res.body.data.services.map((x) => x.name), ["Consultation"]);

  const detail = await invoke(staff.doctorDetail, as(s, { params: { id: doctorId } }));
  assert.equal(detail.res.body.data.doctor.qualifications, "MBBS, MD");
  assert.deepEqual(detail.res.body.data.schedule.weekly, []);

  const edited = await invoke(staff.updateDoctor, as(s, { method: "PATCH", params: { id: doctorId }, body: { name: "Dr Nimal P.", serviceIds: [], experienceYears: 13 } }));
  assert.equal(edited.error, undefined);
  const saved = await models.Doctor.findById(doctorId).populate("userId", "name").lean();
  assert.equal(saved.userId.name, "Dr Nimal P.");
  assert.deepEqual(saved.serviceIds, [], "empty list = offers every service");

  const foreign = await models.Doctor.create({ userId: s.otherDesk._id, clinicId: s.other._id });
  assert.equal((await invoke(staff.doctorDetail, as(s, { params: { id: String(foreign._id) } }))).error.statusCode, 404);
});

test("reception: add, list everyone at the clinic, edit, reset password, sign out, deactivate", async () => {
  const s = await seed();
  const created = await invoke(staff.createReceptionist, as(s, { method: "POST", body: { name: "Desk Two", email: "desk2@example.test" } }));
  assert.equal(created.res.statusCode, 201);
  const dup = await invoke(staff.createReceptionist, as(s, { method: "POST", body: { name: "Again", email: "desk2@example.test" } }));
  assert.equal(dup.error.code, "EMAIL_IN_USE");

  const all = await invoke(staff.listStaff, as(s, { query: {} }));
  assert.deepEqual(all.res.body.data.items.map((i) => [i.role, i.name]), [["clinic_admin", "Ada Admin"], ["receptionist", "Desk One"], ["receptionist", "Desk Two"]]);
  assert.equal(all.res.body.data.items[0].isSelf, true);
  assert.deepEqual(all.res.body.data.counts, { clinic_admin: 1, doctor: 0, receptionist: 2 });

  const id = String(s.desk._id);
  await invoke(staff.updateReceptionist, as(s, { method: "PATCH", params: { userId: id }, body: { name: "Desk Uno" } }));
  assert.equal((await models.User.findById(id)).name, "Desk Uno");

  await models.LoginSession.create({ userId: s.desk._id, tokenId: "t1", expiresAt: new Date(Date.now() + 86_400_000) });
  const reset = await invoke(staff.resetPassword, as(s, { method: "POST", params: { userId: id } }));
  assert.ok(reset.res.body.data.temporaryPassword);
  assert.equal((await models.User.findById(id)).mustChangePassword, true);
  assert.equal(await models.LoginSession.countDocuments({ userId: s.desk._id, revokedAt: null }), 0);

  const off = await invoke(staff.setReceptionistActive, as(s, { method: "PATCH", params: { userId: id }, body: { isActive: false } }));
  assert.equal(off.error, undefined);
  const inactive = await invoke(staff.listStaff, as(s, { query: { status: "inactive" } }));
  assert.deepEqual(inactive.res.body.data.items.map((i) => i.name), ["Desk Uno"]);
  assert.equal((await invoke(staff.resetPassword, as(s, { method: "POST", params: { userId: id } }))).error.code, "ACCOUNT_INACTIVE");

  // Another clinic's receptionist and clinic admins can't be managed from here.
  assert.equal((await invoke(staff.resetPassword, as(s, { method: "POST", params: { userId: String(s.otherDesk._id) } }))).error.statusCode, 404);
  assert.equal((await invoke(staff.signOutEverywhere, as(s, { method: "POST", params: { userId: String(s.admin._id) } }))).error.statusCode, 404);
});
