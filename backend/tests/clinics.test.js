// Super-admin clinic management (S3): summary list, impact preview, create/update with new fields.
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
const req = (extra = {}) => ({ ip: "203.0.113.1", get: () => "clinics-test", body: {}, params: {}, query: {}, user: superAdmin, ...extra });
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
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_clinics" });
});
beforeEach(async () => {
  await mongoose.connection.dropDatabase();
  await models.Clinic.syncIndexes();
});
after(async () => {
  await mongoose.disconnect();
  await replicaSet.stop();
});

test("create stores city and map location, and a duplicate branch code gets a clear 409", async () => {
  const created = await invoke(master.createClinic, req({
    body: { name: "Kandy Branch", code: "kdy", address: "8 Peradeniya Rd", city: "Kandy", phone: "+94812223344", location: { lat: 7.29, lng: 80.63 } },
  }));
  assert.equal(created.error, undefined);
  assert.equal(created.res.body.data.code, "KDY");
  assert.equal(created.res.body.data.city, "Kandy");
  assert.equal(created.res.body.data.location.lat, 7.29);

  const clash = await invoke(master.createClinic, req({ body: { name: "Other", code: "KDY" } }));
  assert.equal(clash.error?.statusCode, 409);
  assert.equal(clash.error?.code, "CLINIC_CODE_IN_USE");
});

test("summary lists admins, active doctors and upcoming appointments, with filters and cities", async () => {
  const [central, galle] = await models.Clinic.create([
    { name: "Central Clinic", code: "CEN", city: "Colombo" },
    { name: "Galle Branch", code: "GAL", city: "Galle", isActive: false },
  ]);
  const admin = await models.User.create({ role: "clinic_admin", name: "Asha Admin", email: "asha@example.test" });
  await models.ClinicStaff.create({ userId: admin._id, clinicId: central._id, role: "clinic_admin" });
  const doctorUser = await models.User.create({ role: "doctor", name: "Doc", email: "doc@example.test" });
  const doctor = await models.Doctor.create({ userId: doctorUser._id, clinicId: central._id });
  const patient = await models.User.create({ role: "patient", name: "Pat", patientId: "12345670" });
  const startsAt = new Date(Date.now() + 86_400_000);
  await models.Appointment.create({ clinicId: central._id, doctorId: doctor._id, patientId: patient._id, startsAt, endsAt: startsAt, status: "confirmed" });

  const all = await invoke(master.clinicSummary, req());
  assert.equal(all.error, undefined);
  const row = all.res.body.data.items.find((item) => item.code === "CEN");
  assert.equal(row.admins[0].name, "Asha Admin");
  assert.equal(row.doctorCount, 1);
  assert.equal(row.upcomingAppointments, 1);
  assert.deepEqual(all.res.body.data.filters.cities, ["Colombo", "Galle"]);

  const inactive = await invoke(master.clinicSummary, req({ query: { status: "inactive" } }));
  assert.deepEqual(inactive.res.body.data.items.map((item) => item.code), ["GAL"]);
  const search = await invoke(master.clinicSummary, req({ query: { search: "colom" } }));
  assert.deepEqual(search.res.body.data.items.map((item) => item.code), ["CEN"]);
  assert.equal(String(galle._id).length, 24);
});

test("impact preview counts staff, doctors, future appointments and linked patients", async () => {
  const clinic = await models.Clinic.create({ name: "Central Clinic", code: "CEN" });
  const reception = await models.User.create({ role: "receptionist", name: "Rec", email: "rec@example.test" });
  await models.ClinicStaff.create({ userId: reception._id, clinicId: clinic._id, role: "receptionist" });
  await models.User.create({ role: "patient", name: "Pat", patientId: "12345671", clinicIds: [clinic._id] });

  const { res, error } = await invoke(master.clinicImpact, req({ params: { id: String(clinic._id) } }));
  assert.equal(error, undefined);
  assert.equal(res.body.data.staff.receptionists, 1);
  assert.equal(res.body.data.linkedPatients, 1);
  assert.equal(res.body.data.futureAppointments, 0);
});
