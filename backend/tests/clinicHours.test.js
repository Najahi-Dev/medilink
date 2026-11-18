// CA-1: clinic details, opening hours and closures, with booked appointments never silently stranded.
const assert = require("node:assert/strict");
const { after, before, beforeEach, test } = require("node:test");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

process.env.APP_TIMEZONE = "Asia/Colombo";
const models = require("../models");
const auditService = require("../services/auditService");
auditService.writeAudit = async () => {};
const hoursController = require("../controllers/clinicHoursController");
const clinicController = require("../controllers/clinicController");

let replicaSet;
const invoke = async (handler, req) => {
  let error;
  const res = { statusCode: undefined, body: undefined, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
  await handler({ ip: "127.0.0.1", get: () => "test", headers: {}, params: {}, query: {}, body: {}, ...req }, res, (e) => { error = e; });
  return { res, error };
};

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ binary: { version: "8.2.6" }, replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_clinic_hours" });
});
beforeEach(() => mongoose.connection.dropDatabase());
after(async () => {
  await mongoose.disconnect();
  await replicaSet.stop();
});

/** The next Monday (clinic calendar) at least 2 days away, as "YYYY-MM-DD". */
const nextMonday = () => {
  const d = new Date(Date.now() + 2 * 86_400_000);
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};
/** A Colombo local time (UTC+5:30) on `day` as an instant. */
const colombo = (day, hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(Date.parse(`${day}T00:00:00Z`) + (h * 60 + m - 330) * 60_000);
};
const week = (close = "20:00") => [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({ dayOfWeek, open: "08:00", close, isClosed: dayOfWeek === 0 }));

const seed = async () => {
  const clinic = await models.Clinic.create({ name: "Central Clinic", code: "CEN", timezone: "Asia/Colombo", openingHours: week() });
  const [admin, docUser, patient] = await models.User.create([
    { name: "Ada", email: "ada@example.test", role: "clinic_admin" },
    { name: "Dr Dee", email: "dee@example.test", role: "doctor" },
    { name: "Pat", mobile: "+94770000001", role: "patient" },
  ]);
  const doctor = await models.Doctor.create({ userId: docUser._id, clinicId: clinic._id });
  const monday = nextMonday();
  const late = colombo(monday, "18:30");
  const bookedSlot = await models.TimeSlot.create({ doctorId: doctor._id, clinicId: clinic._id, startsAt: late, endsAt: new Date(late.getTime() + 1_800_000), status: "booked" });
  await models.TimeSlot.create([
    { doctorId: doctor._id, clinicId: clinic._id, startsAt: colombo(monday, "19:00"), endsAt: colombo(monday, "19:30") },
    { doctorId: doctor._id, clinicId: clinic._id, startsAt: colombo(monday, "09:00"), endsAt: colombo(monday, "09:30") },
  ]);
  const appointment = await models.Appointment.create({
    patientId: patient._id, doctorId: doctor._id, clinicId: clinic._id, timeSlotId: bookedSlot._id,
    startsAt: late, endsAt: new Date(late.getTime() + 1_800_000), status: "confirmed",
  });
  return { clinic, admin, appointment, monday };
};
const as = (admin, clinic, extra) => ({ user: admin, clinicId: clinic._id, ...extra });

test("local time helpers use the clinic's time zone", () => {
  const parts = hoursController.localParts(new Date("2026-11-16T13:00:00Z"), "Asia/Colombo");
  assert.deepEqual(parts, { day: "2026-11-16", dayOfWeek: 1, minutes: 18 * 60 + 30 });
  assert.equal(hoursController.fitsHours(week("17:00"), new Date("2026-11-16T13:00:00Z"), null, "Asia/Colombo"), false);
  assert.equal(hoursController.fitsHours(week("20:00"), new Date("2026-11-16T13:00:00Z"), null, "Asia/Colombo"), true);
});

test("shorter hours list the booked appointment first, then keep it and remove open slots outside", async () => {
  const { clinic, admin, appointment } = await seed();
  const first = await invoke(hoursController.updateHours, as(admin, clinic, { body: { openingHours: week("17:00") } }));
  assert.equal(first.res.statusCode, 409);
  assert.equal(first.res.body.data.affectedCount, 1);
  assert.equal(first.res.body.data.affected[0].patient.name, "Pat");
  assert.equal((await models.Clinic.findById(clinic._id)).openingHours[1].close, "20:00", "nothing saved yet");

  const kept = await invoke(hoursController.updateHours, as(admin, clinic, { body: { openingHours: week("17:00"), strategy: "keep" } }));
  assert.equal(kept.error, undefined);
  assert.deepEqual(kept.res.body.data, { affectedCount: 1, cancelled: 0, removedSlots: 1 });
  assert.equal((await models.Appointment.findById(appointment._id)).status, "confirmed");
  assert.equal(await models.TimeSlot.countDocuments({ status: "available" }), 1, "the 09:00 slot stays");

  const invalid = await invoke(hoursController.updateHours, as(admin, clinic, { body: { openingHours: week("07:00") } }));
  assert.equal(invalid.error.code, "HOURS_INVALID");
});

test("a closure on a booked day can cancel those appointments, then be listed and removed", async () => {
  const { clinic, admin, appointment, monday } = await seed();
  const asked = await invoke(hoursController.addClosure, as(admin, clinic, { body: { date: monday, reason: "Poya day" } }));
  assert.equal(asked.res.statusCode, 409);
  assert.equal(asked.res.body.data.affectedCount, 1);

  const done = await invoke(hoursController.addClosure, as(admin, clinic, { body: { date: monday, reason: "Poya day", strategy: "cancel" } }));
  assert.equal(done.res.statusCode, 201);
  assert.equal(done.res.body.data.cancelled, 1);
  assert.equal(done.res.body.data.removedSlots, 3, "including the slot the cancelled booking freed");
  assert.equal((await models.Appointment.findById(appointment._id)).status, "cancelled");

  const again = await invoke(hoursController.addClosure, as(admin, clinic, { body: { date: monday } }));
  assert.equal(again.error.code, "ALREADY_CLOSED");
  const past = await invoke(hoursController.addClosure, as(admin, clinic, { body: { date: "2020-01-01" } }));
  assert.equal(past.error.code, "CLOSURE_IN_PAST");

  const view = await invoke(clinicController.myClinic, as(admin, clinic));
  assert.deepEqual(view.res.body.data.closures, [{ date: monday, reason: "Poya day" }]);

  const removed = await invoke(hoursController.removeClosure, as(admin, clinic, { params: { date: monday } }));
  assert.equal(removed.error, undefined);
  assert.deepEqual((await invoke(clinicController.myClinic, as(admin, clinic))).res.body.data.closures, []);
});

test("details: contact fields and map pin are saved; clearing a field removes it", async () => {
  const { clinic, admin } = await seed();
  const saved = await invoke(hoursController.updateDetails, as(admin, clinic, { body: { address: "1 Main St", city: "Colombo", phone: "+94112345678", location: { lat: 6.9, lng: 79.86 } } }));
  assert.equal(saved.error, undefined);
  let after = await models.Clinic.findById(clinic._id).lean();
  assert.equal(after.city, "Colombo");
  assert.deepEqual(after.location, { lat: 6.9, lng: 79.86 });
  await invoke(hoursController.updateDetails, as(admin, clinic, { body: { phone: "", location: null } }));
  after = await models.Clinic.findById(clinic._id).lean();
  assert.equal(after.phone, undefined);
  assert.equal(after.location?.lat, undefined);
});
