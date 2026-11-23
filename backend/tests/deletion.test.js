// Super admin deletion: users are anonymised (history kept), clinics only when empty, single records
// cascade to what belongs to them, shared master data only when unused.
const assert = require("node:assert/strict");
const { after, afterEach, before, test } = require("node:test");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

const M = require("../models");
const auditService = require("../services/auditService");
const audits = [];
auditService.writeAudit = async (_req, entry) => { audits.push(entry); };
const del = require("../controllers/deletionController");

let replicaSet;
const invoke = async (handler, req) => {
  let error;
  const res = { statusCode: undefined, body: undefined, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
  await handler({ ip: "127.0.0.1", get: () => "test", headers: {}, params: {}, query: {}, body: { confirm: "DELETE" }, ...req }, res, (e) => { error = e; });
  return { res, error };
};
const day = (n) => new Date(Date.now() + n * 86_400_000);

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ binary: { version: "8.2.6" }, replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_deletion" });
});
afterEach(async () => {
  audits.length = 0;
  await mongoose.connection.dropDatabase();
});
after(async () => {
  await mongoose.disconnect();
  await replicaSet.stop();
});

async function world() {
  const superAdmin = await M.User.create({ role: "super_admin", name: "Root", email: "root@medilink.test", isActive: true });
  const clinic = await M.Clinic.create({ name: "Test Clinic", code: "TST" });
  const docUser = await M.User.create({ role: "doctor", name: "Dr Test", email: "doc@medilink.test", clinicIds: [clinic._id] });
  const doctor = await M.Doctor.create({ userId: docUser._id, clinicId: clinic._id });
  const patient = await M.User.create({
    role: "patient", name: "Pat Silva", email: "pat@medilink.test", mobile: "+94770000001", nic: "990000001V",
    dateOfBirth: new Date("1990-01-01"), address: "1 Main St", medicalNotes: "Allergic to penicillin", clinicIds: [clinic._id],
  });
  const past = await M.Appointment.create({ patientId: patient._id, doctorId: doctor._id, clinicId: clinic._id, startsAt: day(-10), status: "completed" });
  await M.Payment.create({ appointmentId: past._id, patientId: patient._id, amount: 1500, status: "paid" });
  await M.ConsultationRecord.create({ appointmentId: past._id, doctorId: doctor._id, patientId: patient._id, diagnosis: "Flu" });
  return { superAdmin, clinic, docUser, doctor, patient, past };
}

test("deleting a patient wipes personal details but keeps their visit history", async () => {
  const w = await world();
  const impact = await invoke(del.userImpact, { user: w.superAdmin, params: { id: w.patient._id } });
  assert.deepEqual({ ...impact.res.body.data, name: undefined }, { name: undefined, role: "patient", appointments: 1, records: 1, payments: 1, upcoming: 0 });

  const r = await invoke(del.deleteUser, { user: w.superAdmin, params: { id: w.patient._id } });
  assert.equal(r.error, undefined);
  const after = await M.User.findById(w.patient._id).lean();
  assert.equal(after.name, "Deleted user");
  assert.equal(after.isActive, false);
  assert.ok(after.deletedAt);
  for (const f of ["email", "mobile", "nic", "dateOfBirth", "address", "medicalNotes", "patientId"]) assert.equal(after[f], undefined, `${f} wiped`);
  // History stays, pointing at the anonymised account.
  assert.equal(await M.Appointment.countDocuments({ patientId: w.patient._id }), 1);
  assert.equal(await M.Payment.countDocuments({ patientId: w.patient._id }), 1);
  assert.equal(await M.ConsultationRecord.countDocuments({ patientId: w.patient._id }), 1);
  // The audit entry doesn't repeat the person's details.
  assert.equal(audits[0].action, "user.deleted");
  assert.ok(!JSON.stringify(audits[0]).includes("Pat Silva"));
  // Already deleted: gone.
  assert.equal((await invoke(del.deleteUser, { user: w.superAdmin, params: { id: w.patient._id } })).error.statusCode, 404);
});

test("users with upcoming appointments, yourself and the last super admin can't be deleted", async () => {
  const w = await world();
  await M.Appointment.create({ patientId: w.patient._id, doctorId: w.doctor._id, clinicId: w.clinic._id, startsAt: day(3), status: "confirmed" });
  assert.equal((await invoke(del.deleteUser, { user: w.superAdmin, params: { id: w.patient._id } })).error.code, "HAS_UPCOMING_APPOINTMENTS");
  assert.equal((await invoke(del.deleteUser, { user: w.superAdmin, params: { id: w.docUser._id } })).error.code, "HAS_UPCOMING_APPOINTMENTS");
  assert.equal((await invoke(del.deleteUser, { user: w.superAdmin, params: { id: w.superAdmin._id } })).error.code, "SELF_DELETE");
  const other = await M.User.create({ role: "super_admin", name: "Only other", email: "other@medilink.test", isActive: false });
  assert.equal((await invoke(del.deleteUser, { user: other, params: { id: w.superAdmin._id } })).error.code, "LAST_SUPER_ADMIN");
});

test("a clinic can be deleted only when it is empty", async () => {
  const w = await world();
  const blocked = await invoke(del.deleteClinic, { user: w.superAdmin, params: { id: w.clinic._id } });
  assert.equal(blocked.error.code, "CLINIC_NOT_EMPTY");
  assert.ok(await M.Clinic.exists({ _id: w.clinic._id }));

  const empty = await M.Clinic.create({ name: "Mistake Clinic", code: "OOPS" });
  await M.Service.create({ clinicId: empty._id, name: "Checkup", price: 100, durationMinutes: 20 });
  const impact = await invoke(del.clinicImpact, { user: w.superAdmin, params: { id: empty._id } });
  assert.equal(impact.res.body.data.deletable, true);
  assert.equal((await invoke(del.deleteClinic, { user: w.superAdmin, params: { id: empty._id } })).error, undefined);
  assert.equal(await M.Clinic.exists({ _id: empty._id }), null);
  assert.equal(await M.Service.countDocuments({ clinicId: empty._id }), 0);
});

test("deleting an appointment removes its payments and visit note and frees a future slot", async () => {
  const w = await world();
  const slot = await M.TimeSlot.create({ doctorId: w.doctor._id, clinicId: w.clinic._id, startsAt: day(2), endsAt: day(2.01), status: "booked" });
  const future = await M.Appointment.create({ patientId: w.patient._id, doctorId: w.doctor._id, clinicId: w.clinic._id, startsAt: day(2), timeSlotId: slot._id });
  assert.equal((await invoke(del.deleteAppointment, { user: w.superAdmin, params: { id: future._id } })).error, undefined);
  assert.equal((await M.TimeSlot.findById(slot._id)).status, "available");

  assert.equal((await invoke(del.deleteAppointment, { user: w.superAdmin, params: { id: w.past._id } })).error, undefined);
  assert.equal(await M.Payment.countDocuments({ appointmentId: w.past._id }), 0);
  assert.equal(await M.ConsultationRecord.countDocuments({ appointmentId: w.past._id }), 0);
});

test("a visit note can be deleted on its own; services only when unused", async () => {
  const w = await world();
  assert.equal((await invoke(del.deleteRecord, { user: w.superAdmin, params: { appointmentId: w.past._id } })).error, undefined);
  assert.equal(await M.Appointment.countDocuments({ _id: w.past._id }), 1);
  assert.equal(await M.ConsultationRecord.countDocuments(), 0);

  const used = await M.Service.create({ clinicId: w.clinic._id, name: "Used", price: 1, durationMinutes: 20 });
  await M.Appointment.updateOne({ _id: w.past._id }, { $set: { serviceId: used._id } });
  const unused = await M.Service.create({ clinicId: w.clinic._id, name: "Unused", price: 1, durationMinutes: 20 });
  const list = await invoke(del.listUnused, { user: w.superAdmin });
  assert.deepEqual(list.res.body.data.services.map((s) => s.name), ["Unused"]);
  assert.equal((await invoke(del.deleteService, { user: w.superAdmin, params: { id: used._id } })).error.code, "IN_USE");
  assert.equal((await invoke(del.deleteService, { user: w.superAdmin, params: { id: unused._id } })).error, undefined);
});
