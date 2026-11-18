// CA-2: clinic services — list, create/edit with doctor assignment, deactivation, visit types.
const assert = require("node:assert/strict");
const { after, before, beforeEach, test } = require("node:test");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

const models = require("../models");
const auditService = require("../services/auditService");
auditService.writeAudit = async () => {};
const services = require("../controllers/clinicServicesController");
const { bookAppointment } = require("../services/bookingService");

let replicaSet;
const invoke = async (handler, req) => {
  let error;
  const res = { statusCode: undefined, body: undefined, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
  await handler({ ip: "127.0.0.1", get: () => "test", headers: {}, params: {}, query: {}, body: {}, ...req }, res, (e) => { error = e; });
  return { res, error };
};

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ binary: { version: "8.2.6" }, replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_clinic_services" });
});
beforeEach(() => mongoose.connection.dropDatabase());
after(async () => {
  await mongoose.disconnect();
  await replicaSet.stop();
});

const seed = async () => {
  const [clinic, other] = await models.Clinic.create([{ name: "Central", code: "CEN" }, { name: "Kandy", code: "KAN" }]);
  const [admin, u1, u2, u3, patient] = await models.User.create([
    { name: "Ada", email: "ada@example.test", role: "clinic_admin" },
    { name: "Dr All", email: "all@example.test", role: "doctor" },
    { name: "Dr Some", email: "some@example.test", role: "doctor" },
    { name: "Dr Elsewhere", email: "else@example.test", role: "doctor" },
    { name: "Pat", mobile: "+94770000001", role: "patient" },
  ]);
  const [consult, dental] = await models.Service.create([
    { clinicId: clinic._id, name: "Consultation", durationMinutes: 15, price: 1500 },
    { clinicId: clinic._id, name: "Dental check", durationMinutes: 30, price: 3000 },
  ]);
  const [all, some, elsewhere] = await models.Doctor.create([
    { userId: u1._id, clinicId: clinic._id, serviceIds: [], consultationTypes: ["in_person", "online"] },
    { userId: u2._id, clinicId: clinic._id, serviceIds: [dental._id], consultationTypes: ["in_person", "online"] },
    { userId: u3._id, clinicId: other._id },
  ]);
  return { clinic, admin, consult, dental, all, some, elsewhere, patient };
};
const as = (s, extra) => ({ user: s.admin, clinicId: s.clinic._id, ...extra });

test("list shows each service's doctors, honouring 'offers every service'", async () => {
  const s = await seed();
  const { res } = await invoke(services.list, as(s));
  const byName = Object.fromEntries(res.body.data.items.map((i) => [i.name, i]));
  assert.deepEqual(byName.Consultation.doctors.map((d) => d.name), ["Dr All"]);
  assert.deepEqual(byName["Dental check"].doctors.map((d) => d.name).sort(), ["Dr All", "Dr Some"]);
  assert.deepEqual(byName.Consultation.consultationTypes, ["in_person", "online"], "older services allow both");
  assert.deepEqual(res.body.data.counts, { active: 2, inactive: 0 });
});

test("create with doctors; names are unique per clinic; unticking an 'all services' doctor keeps their others", async () => {
  const s = await seed();
  const created = await invoke(services.create, as(s, { body: { name: "Physio", durationMinutes: 45, price: 4000, consultationTypes: ["in_person"], doctorIds: [String(s.some._id)] } }));
  assert.equal(created.res.statusCode, 201);
  const physio = created.res.body.data.id;
  // Dr All offered everything; not ticked, so now gets every other active service explicitly.
  const all = await models.Doctor.findById(s.all._id).lean();
  assert.deepEqual(all.serviceIds.map(String).sort(), [String(s.consult._id), String(s.dental._id)].sort());
  const some = await models.Doctor.findById(s.some._id).lean();
  assert.deepEqual(some.serviceIds.map(String).sort(), [String(s.dental._id), String(physio)].sort());

  const dup = await invoke(services.create, as(s, { body: { name: "physio", durationMinutes: 30, price: 0, consultationTypes: ["online"] } }));
  assert.equal(dup.error.code, "SERVICE_NAME_TAKEN");

  const foreign = await invoke(services.update, as(s, { params: { id: String(physio) }, body: { doctorIds: [String(s.elsewhere._id)] } }));
  assert.equal(foreign.error.code, "UNKNOWN_DOCTOR");
});

test("a doctor can't be left with no services", async () => {
  const s = await seed();
  const blocked = await invoke(services.update, as(s, { params: { id: String(s.dental._id) }, body: { doctorIds: [String(s.all._id)] } }));
  assert.equal(blocked.error.code, "DOCTOR_NEEDS_SERVICE");
  assert.deepEqual(blocked.error.data.doctors, ["Dr Some"]);
});

test("deactivating warns about bookings and slots, then frees open slots; visit types are enforced when booking", async () => {
  const s = await seed();
  const future = new Date(Date.now() + 2 * 86_400_000);
  const [booked, open] = await models.TimeSlot.create([
    { doctorId: s.some._id, clinicId: s.clinic._id, serviceId: s.dental._id, startsAt: future, endsAt: new Date(future.getTime() + 1_800_000), status: "booked" },
    { doctorId: s.some._id, clinicId: s.clinic._id, serviceId: s.dental._id, startsAt: new Date(future.getTime() + 3_600_000), endsAt: new Date(future.getTime() + 5_400_000) },
  ]);
  await models.Appointment.create({ patientId: s.patient._id, doctorId: s.some._id, clinicId: s.clinic._id, serviceId: s.dental._id, timeSlotId: booked._id, startsAt: future, status: "confirmed" });

  const asked = await invoke(services.setActive, as(s, { params: { id: String(s.dental._id) }, body: { isActive: false } }));
  assert.equal(asked.res.statusCode, 409);
  assert.equal(asked.res.body.data.upcomingAppointments, 1);
  assert.deepEqual(asked.res.body.data.doctorsWithOnlyThisService, ["Dr Some"]);

  const done = await invoke(services.setActive, as(s, { params: { id: String(s.dental._id) }, body: { isActive: false, confirm: true } }));
  assert.equal(done.res.body.data.releasedSlots, 1);
  assert.equal((await models.TimeSlot.findById(open._id)).serviceId, undefined);

  await invoke(services.update, as(s, { params: { id: String(s.consult._id) }, body: { consultationTypes: ["in_person"] } }));
  const slot = await models.TimeSlot.create({ doctorId: s.all._id, clinicId: s.clinic._id, startsAt: new Date(future.getTime() + 7_200_000), endsAt: new Date(future.getTime() + 9_000_000) });
  await assert.rejects(
    bookAppointment({ slotId: slot._id, patientId: s.patient._id, bookedBy: s.patient._id, serviceId: s.consult._id, consultationType: "online" }),
    { code: "VISIT_TYPE_NOT_OFFERED" },
  );
});
