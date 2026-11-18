// Clinic admin foundations (CA-0): own clinic summary, today in clinic time, clinic in /auth/me.
const assert = require("node:assert/strict");
const { after, before, beforeEach, test } = require("node:test");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

process.env.APP_TIMEZONE = "Asia/Colombo";
const models = require("../models");
const clinic = require("../controllers/clinicController");
const auth = require("../controllers/authController");
const clinicScope = require("../middleware/clinicScope");

let replicaSet;
const invoke = async (handler, req) => {
  let error;
  const res = { statusCode: undefined, body: undefined, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
  await handler(req, res, (e) => { error = e; });
  return { res, error };
};
/** Run clinicScope, then the handler, like the route does. */
const scoped = async (handler, user) => {
  const req = { user, params: {}, query: {}, body: {} };
  let scopeError;
  await clinicScope(req, {}, (e) => { scopeError = e; });
  if (scopeError) return { error: scopeError };
  return invoke(handler, req);
};

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ binary: { version: "8.2.6" }, replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_clinic_home" });
});
beforeEach(() => mongoose.connection.dropDatabase());
after(async () => {
  await mongoose.disconnect();
  await replicaSet.stop();
});

const seed = async () => {
  const [mine, other] = await models.Clinic.create([
    { name: "Central Clinic", code: "CEN", city: "Colombo", timezone: "Asia/Colombo" },
    { name: "Kandy Clinic", code: "KAN" },
  ]);
  const [admin, docUser, desk, patient, otherDoc] = await models.User.create([
    { name: "Ada Admin", email: "ada@example.test", role: "clinic_admin" },
    { name: "Dr Dee", email: "dee@example.test", role: "doctor" },
    { name: "Desk", email: "desk@example.test", role: "receptionist" },
    { name: "Pat", mobile: "+94770000001", role: "patient", patientId: "12345678" },
    { name: "Dr Other", email: "other@example.test", role: "doctor" },
  ]);
  await models.ClinicStaff.create([
    { userId: admin._id, clinicId: mine._id, role: "clinic_admin" },
    { userId: docUser._id, clinicId: mine._id, role: "doctor" },
    { userId: desk._id, clinicId: mine._id, role: "receptionist" },
    { userId: otherDoc._id, clinicId: other._id, role: "doctor" },
  ]);
  const [doctor, elsewhere] = await models.Doctor.create([
    { userId: docUser._id, clinicId: mine._id },
    { userId: otherDoc._id, clinicId: other._id },
  ]);
  await models.Service.create({ clinicId: mine._id, name: "Consultation", durationMinutes: 15 });
  await models.SupportTicket.create([
    { createdBy: patient._id, clinicId: mine._id, subject: "Parking", description: "Where can I park?" },
    { createdBy: patient._id, clinicId: mine._id, subject: "Done", description: "x", status: "resolved" },
    { createdBy: patient._id, clinicId: other._id, subject: "Other clinic", description: "x" },
  ]);
  return { mine, other, admin, doctor, elsewhere, patient };
};

test("GET /clinic returns only the admin's own clinic with staff and service counts", async () => {
  const { admin } = await seed();
  const { res, error } = await scoped(clinic.myClinic, admin);
  assert.equal(error, undefined);
  const data = res.body.data;
  assert.equal(data.code, "CEN");
  assert.equal(data.timezone, "Asia/Colombo");
  assert.deepEqual(data.counts, { doctors: 1, reception: 1, services: 1 });
});

test("today counts this clinic's appointments for the local day and its open tickets", async () => {
  const { admin, doctor, elsewhere, patient, mine, other } = await seed();
  const now = Date.now();
  const base = { patientId: patient._id, doctorId: doctor._id, clinicId: mine._id };
  // A time later today is hard to pin across time zones, so use "now" (always today, clinic time,
  // unless the test runs within seconds of local midnight).
  const today = new Date(now);
  await models.Appointment.create([
    { ...base, startsAt: today, status: "confirmed" },
    { ...base, startsAt: today, status: "arrived" },
    { ...base, startsAt: today, status: "completed" },
    { ...base, startsAt: today, status: "no_show" },
    { ...base, startsAt: today, status: "rescheduled" },
    { ...base, startsAt: new Date(now + 3 * 86_400_000), status: "confirmed" },
    { patientId: patient._id, doctorId: elsewhere._id, clinicId: other._id, startsAt: today, status: "confirmed" },
  ]);
  const { res, error } = await scoped(clinic.today, admin);
  assert.equal(error, undefined);
  const data = res.body.data;
  assert.deepEqual(data.counts, { total: 4, waiting: 1, arrived: 1, completed: 1, cancelled: 0, noShow: 1 });
  assert.equal(data.upcomingNext7Days, 1);
  assert.equal(data.openTickets, 1);
  assert.deepEqual(data.tickets.map((t) => t.subject), ["Parking"]);
  assert.equal(data.appointments[0].patient.patientId, "12345678");
  assert.equal(data.appointments[0].doctor.name, "Dr Dee");
});

test("/auth/me includes the clinic for clinic staff, and an inactive clinic blocks /clinic", async () => {
  const { admin, mine } = await seed();
  const me = await invoke(auth.me, { user: admin });
  assert.deepEqual(
    { ...me.res.body.data.clinic, id: String(me.res.body.data.clinic.id) },
    { id: String(mine._id), name: "Central Clinic", code: "CEN", isActive: true },
  );
  await models.Clinic.updateOne({ _id: mine._id }, { $set: { isActive: false } });
  const blocked = await scoped(clinic.myClinic, admin);
  assert.equal(blocked.error.statusCode, 403);
});
