// Cross-clinic report (S6): grouping, revenue, ratings, clinic filter, ranges and CSV.
const assert = require("node:assert/strict");
const { after, before, beforeEach, test } = require("node:test");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

process.env.APP_TIMEZONE = "Asia/Colombo";
const models = require("../models");
const reports = require("../controllers/reportsController");

let replicaSet;
const invoke = async (query) => {
  let error;
  const res = {
    statusCode: undefined, body: undefined, headers: {},
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    send(body) { this.body = body; return this; },
    setHeader(name, value) { this.headers[name] = value; },
  };
  await reports.crossClinic({ query, user: { role: "super_admin" } }, res, (e) => { error = e; });
  return { res, error };
};

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ binary: { version: "8.2.6" }, replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_reports" });
});
beforeEach(() => mongoose.connection.dropDatabase());
after(async () => {
  await mongoose.disconnect();
  await replicaSet.stop();
});

const seed = async () => {
  const [central, north, closed] = await models.Clinic.create([
    { name: "Central Clinic", code: "CEN" }, { name: "North Clinic", code: "NOR" }, { name: "Closed Clinic", code: "CLO", isActive: false },
  ]);
  const [pat1, pat2, docUser1, docUser2] = await models.User.create([
    { name: "Pat One", mobile: "+94771230001", role: "patient" },
    { name: "Pat Two", mobile: "+94771230002", role: "patient" },
    { name: "Dr Central", email: "c@example.test", role: "doctor" },
    { name: "Dr North", email: "n@example.test", role: "doctor" },
  ]);
  const [doc1, doc2] = await models.Doctor.create([
    { userId: docUser1._id, clinicId: central._id, specialization: "General" },
    { userId: docUser2._id, clinicId: north._id, specialization: "General" },
  ]);
  const [svc1, svc2] = await models.Service.create([
    { clinicId: central._id, name: "Consultation", price: 1000, durationMinutes: 15 },
    { clinicId: north._id, name: "Check-up", price: 2000, durationMinutes: 30 },
  ]);
  // 2026-03-10 and 2026-04-05, clinic time.
  const march = new Date("2026-03-10T04:00:00.000Z");
  const april = new Date("2026-04-05T04:00:00.000Z");
  const a = { patientId: pat1._id, doctorId: doc1._id, clinicId: central._id, serviceId: svc1._id };
  const b = { patientId: pat2._id, doctorId: doc2._id, clinicId: north._id, serviceId: svc2._id };
  const [done1, , , done2] = await models.Appointment.create([
    { ...a, startsAt: march, status: "completed" },
    { ...a, startsAt: april, status: "cancelled" },
    { ...a, startsAt: april, status: "rescheduled" },
    { ...b, startsAt: april, status: "completed" },
    { ...b, startsAt: april, status: "no_show" },
    { ...a, startsAt: new Date("2025-12-01T04:00:00.000Z"), status: "completed" }, // outside the range
  ]);
  await models.Payment.create([
    { appointmentId: done1._id, patientId: pat1._id, amount: 1000, status: "paid" },
    { appointmentId: done2._id, patientId: pat2._id, amount: 2000, status: "paid" },
    { appointmentId: done2._id, patientId: pat2._id, amount: 500, status: "failed" },
  ]);
  await models.Review.create({ appointmentId: done2._id, patientId: pat2._id, doctorId: doc2._id, clinicId: north._id, rating: 4 });
  return { central, north, closed };
};

test("groups by clinic with revenue, rates, ratings and every active clinic listed", async () => {
  const { central, north } = await seed();
  const { res, error } = await invoke({ startDate: "2026-03-01", endDate: "2026-04-30" });
  assert.equal(error, undefined);
  const data = res.body.data;
  assert.equal(data.groupBy, "clinic");
  assert.equal(data.totals.total, 4, "rescheduled and out-of-range appointments are left out");
  assert.equal(data.totals.revenue, 3000, "only paid payments count");
  assert.equal(data.totals.patients, 2);
  const byCode = Object.fromEntries(data.rows.map((r) => [r.detail, r]));
  assert.deepEqual(Object.keys(byCode).sort(), ["CEN", "NOR"], "inactive clinics without bookings are not listed");
  assert.equal(byCode.CEN.key, String(central._id));
  assert.equal(byCode.CEN.total, 2);
  assert.equal(byCode.CEN.cancellationRate, 50);
  assert.equal(byCode.NOR.key, String(north._id));
  assert.equal(byCode.NOR.noShowRate, 50);
  assert.equal(byCode.NOR.averageRating, 4);
  assert.equal(byCode.CEN.averageRating, null);
  assert.deepEqual(data.trend.map((t) => [t.month, t.total]), [["2026-03", 1], ["2026-04", 3]]);
});

test("groups by month, service and doctor, and filters by clinic", async () => {
  const { north } = await seed();
  const months = (await invoke({ startDate: "2026-02-01", endDate: "2026-04-30", groupBy: "month" })).res.body.data;
  assert.deepEqual(months.rows.map((r) => [r.key, r.total]), [["2026-02", 0], ["2026-03", 1], ["2026-04", 3]]);

  const services = (await invoke({ startDate: "2026-03-01", endDate: "2026-04-30", groupBy: "service" })).res.body.data;
  assert.deepEqual(services.rows.map((r) => [r.label, r.detail, r.total]), [["Check-up", "NOR", 2], ["Consultation", "CEN", 2]]);

  const doctors = (await invoke({ startDate: "2026-03-01", endDate: "2026-04-30", groupBy: "doctor", clinicIds: String(north._id) })).res.body.data;
  assert.deepEqual(doctors.rows.map((r) => [r.label, r.total]), [["Dr North", 2]]);
  assert.equal(doctors.totals.total, 2);
});

test("rejects bad ranges and exports CSV", async () => {
  await seed();
  assert.equal((await invoke({ startDate: "2026-05-01", endDate: "2026-04-01" })).error.code, "INVALID_RANGE");
  assert.equal((await invoke({ startDate: "2025-01-01", endDate: "2026-04-01" })).error.code, "INVALID_RANGE");
  const { res } = await invoke({ startDate: "2026-03-01", endDate: "2026-04-30", format: "csv" });
  assert.match(res.headers["content-disposition"], /medilink-report-by-clinic-2026-03-01-to-2026-04-30\.csv/);
  const lines = res.body.split("\r\n");
  assert.match(lines[0], /^"Clinic","Code","Appointments"/);
  assert.match(lines.at(-1), /^"All","","4"/);
});
