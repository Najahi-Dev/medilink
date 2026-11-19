// Super admin dashboard (S2): headline numbers, trends, clinic performance and service demand.
const assert = require("node:assert/strict");
const { after, before, beforeEach, test } = require("node:test");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

process.env.APP_TIMEZONE = "Asia/Colombo";
const models = require("../models");
const overview = require("../controllers/overviewController");

let replicaSet;
const invoke = async () => {
  let error;
  const res = { statusCode: undefined, body: undefined, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
  await overview.overview({ query: {}, user: { role: "super_admin" } }, res, (e) => { error = e; });
  return { res, error };
};

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ binary: { version: "8.2.6" }, replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_overview" });
});
beforeEach(() => mongoose.connection.dropDatabase());
after(async () => {
  await mongoose.disconnect();
  await replicaSet.stop();
});

test("headline numbers, trends and clinic performance count the right appointments", async () => {
  const [central, quiet] = await models.Clinic.create([{ name: "Central Clinic", code: "CEN" }, { name: "Quiet Clinic", code: "QUI" }]);
  const [patient, docUser] = await models.User.create([
    { name: "Pat", mobile: "+94771230001", role: "patient" },
    { name: "Doc", email: "doc@example.test", role: "doctor" },
  ]);
  const doctor = await models.Doctor.create({ userId: docUser._id, clinicId: central._id, specialization: "General", consultationFee: 1000 }).catch(() => null)
    || await models.Doctor.findOne({ userId: docUser._id });
  const service = await models.Service.create({ clinicId: central._id, name: "General consultation", price: 1000, durationMinutes: 15 }).catch((e) => { throw e; });
  const recently = new Date(Date.now() - 60_000);
  const lastMonth = new Date(overview.monthStart(-1).getTime() + 86_400_000);
  const base = { patientId: patient._id, doctorId: doctor._id, clinicId: central._id, serviceId: service._id };
  await models.Appointment.create([
    { ...base, startsAt: recently, status: "completed" },
    { ...base, startsAt: recently, status: "cancelled" },
    { ...base, startsAt: recently, status: "rescheduled" },
    { ...base, startsAt: lastMonth, status: "completed" },
  ]);

  const { res, error } = await invoke();
  assert.equal(error, undefined);
  const data = res.body.data;
  assert.equal(data.kpis.appointmentsThisMonth, 2, "rescheduled appointments are not counted");
  assert.equal(data.kpis.appointmentsLastMonth, 1);
  assert.equal(data.kpis.cancellationRateThisMonth, 50);
  assert.equal(data.kpis.newPatientsThisMonth, 1);
  assert.equal(data.kpis.activeClinics, 2);
  assert.equal(data.kpis.activeByRole.doctor, 1);
  assert.equal(data.appointmentTrend.length, 12);
  assert.deepEqual(data.appointmentTrend.at(-1), { month: data.appointmentTrend.at(-1).month, total: 2, cancelled: 1 });
  assert.equal(data.appointmentTrend.at(-2).total, 1);
  const [busy, idle] = data.clinicPerformance;
  assert.equal(busy.code, "CEN");
  assert.equal(busy.total, 2);
  assert.equal(busy.cancellationRate, 50);
  assert.equal(idle.code, "QUI", "clinics with no bookings still appear");
  assert.equal(idle.total, 0);
  assert.equal(data.serviceDemand[0].name, "General consultation");
  assert.equal(data.serviceDemand[0].count, 3);
});
