// CA-7 patients, CA-8 clinic settings (and their effect on booking + messages), CA-9 overview/report.
const assert = require("node:assert/strict");
const { after, before, beforeEach, test } = require("node:test");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

process.env.APP_TIMEZONE = "Asia/Colombo";
const models = require("../models");
const auditService = require("../services/auditService");
auditService.writeAudit = async () => {};
const { configureSmsProvider } = require("../services/smsService");
configureSmsProvider(async () => ({ accepted: true }));
const patients = require("../controllers/clinicPatientsController");
const settings = require("../controllers/clinicSettingsController");
const clinicController = require("../controllers/clinicController");
const reports = require("../controllers/reportsController");
const clinicSettings = require("../services/clinicSettingsService");
const { bookAppointment } = require("../services/bookingService");
const { flushBackground } = require("../services/notificationService");

let replicaSet;
const invoke = async (handler, req) => {
  let error;
  const res = { statusCode: undefined, body: undefined, headers: {}, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; }, send(b) { this.body = b; return this; }, setHeader(k, v) { this.headers[k] = v; } };
  await handler({ ip: "127.0.0.1", get: () => "test", headers: {}, params: {}, query: {}, body: {}, ...req }, res, (e) => { error = e; });
  return { res, error };
};

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ binary: { version: "8.2.6" }, replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_clinic_ps" });
});
beforeEach(async () => {
  await mongoose.connection.dropDatabase();
});
after(async () => {
  await flushBackground();
  await mongoose.disconnect();
  await replicaSet.stop();
});

const seed = async () => {
  const [clinic, other] = await models.Clinic.create([{ name: "Central Clinic", code: "CEN", timezone: "Asia/Colombo" }, { name: "Kandy", code: "KAN" }]);
  clinicSettings.clear(clinic._id);
  const [admin, docUser, ann, bob, stranger] = await models.User.create([
    { name: "Ada", email: "ada@example.test", role: "clinic_admin" },
    { name: "Dr Dee Perera", email: "dee@example.test", role: "doctor" },
    { name: "Ann Silva", email: "ann@example.test", mobile: "+94770001111", nic: "851234567V", role: "patient", patientId: "11112222" },
    { name: "Bob Fernando", mobile: "+94770002222", role: "patient", patientId: "33334444", clinicIds: [clinic._id] },
    { name: "Elsewhere", mobile: "+94770003333", role: "patient", patientId: "55556666" },
  ]);
  const doctor = await models.Doctor.create({ userId: docUser._id, clinicId: clinic._id });
  const otherDoctor = await models.Doctor.create({ userId: admin._id, clinicId: other._id });
  const past = new Date(Date.now() - 3 * 86_400_000);
  const future = new Date(Date.now() + 3 * 86_400_000);
  await models.Appointment.create([
    { patientId: ann._id, doctorId: doctor._id, clinicId: clinic._id, startsAt: past, endsAt: new Date(past.getTime() + 1_800_000), status: "completed" },
    { patientId: ann._id, doctorId: doctor._id, clinicId: clinic._id, startsAt: future, endsAt: new Date(future.getTime() + 1_800_000), status: "confirmed" },
    { patientId: stranger._id, doctorId: otherDoctor._id, clinicId: other._id, startsAt: future, status: "confirmed" },
  ]);
  await models.SupportTicket.create({ createdBy: ann._id, clinicId: clinic._id, subject: "Parking", description: "Where?" });
  return { clinic, admin, doctor, ann, bob, stranger };
};
const as = (s, extra) => ({ user: s.admin, clinicId: s.clinic._id, ...extra });

test("patients: only this clinic's, masked in the list, full story in the detail; contact can't be edited here", async () => {
  const s = await seed();
  const list = await invoke(patients.list, as(s));
  assert.deepEqual(list.res.body.data.items.map((p) => p.name), ["Ann Silva", "Bob Fernando"]);
  const ann = list.res.body.data.items[0];
  assert.equal(ann.mobile, "•••• 1111");
  assert.equal(ann.email, "a•••@example.test");
  assert.equal(ann.visits, 1);
  assert.ok(ann.nextVisit);
  assert.equal((await invoke(patients.list, as(s, { query: { search: "3333" } }))).res.body.data.pagination.total, 1, "search by phone digits (Bob)");

  const detail = await invoke(patients.detail, as(s, { params: { id: String(s.ann._id) } }));
  assert.equal(detail.res.body.data.mobile, "+94770001111");
  assert.equal(detail.res.body.data.appointments.length, 2);
  assert.deepEqual(detail.res.body.data.requests.map((r) => r.subject), ["Parking"]);
  assert.equal((await invoke(patients.detail, as(s, { params: { id: String(s.stranger._id) } }))).error.statusCode, 404);

  await invoke(patients.update, as(s, { params: { id: String(s.bob._id) }, body: { name: "Bob F.", notificationPreferences: { sms: false } } }));
  const bob = await models.User.findById(s.bob._id).lean();
  assert.equal(bob.name, "Bob F.");
  assert.equal(bob.notificationPreferences.sms, false);
});

test("clinic settings: system fallback, validation of templates, save, reset; auto-confirm and templates used by booking", async () => {
  const s = await seed();
  const view = await invoke(settings.get, as(s));
  const booking = view.res.body.data.sections.find((x) => x.id === "booking");
  assert.deepEqual(booking.fields.map((f) => [f.key, f.value, f.source]), [["bookingWindowDays", 30, "default"], ["cancellationCutoffHours", 24, "default"], ["autoConfirm", true, "default"]]);

  const bad = await invoke(settings.save, as(s, { params: { section: "messages" }, body: { values: { "template.booked": "Hello {name}" } } }));
  assert.equal(bad.error.code, "VALIDATION_FAILED");

  await invoke(settings.save, as(s, { params: { section: "booking" }, body: { values: { autoConfirm: false, bookingWindowDays: 14 } } }));
  await invoke(settings.save, as(s, { params: { section: "messages" }, body: { values: { "template.booked": "Booked: {patient} sees {doctor} on {date} at {time} ({clinic})." } } }));
  assert.equal(await clinicSettings.get(s.clinic._id, "bookingWindowDays"), 14);

  const start = new Date(Date.UTC(2030, 0, 7, 4, 0)); // Mon 7 Jan 2030, 09:30 in Colombo
  const slot = await models.TimeSlot.create({ doctorId: s.doctor._id, clinicId: s.clinic._id, startsAt: start, endsAt: new Date(start.getTime() + 1_800_000) });
  const appointment = await bookAppointment({ slotId: slot._id, patientId: s.ann._id, bookedBy: s.ann._id, bookingSource: "online" });
  assert.equal(appointment.status, "pending", "online bookings wait when auto-confirm is off");
  const note = await models.Notification.findOne({ userId: s.ann._id, type: "appointment.booked" }).lean();
  assert.equal(note.title, "Appointment requested");
  assert.match(note.body, /^Booked: Ann sees Dr Dee Perera on Mon, Jan 7 at 9:30 AM \(Central Clinic\)\. The clinic will confirm it soon\.$/);

  const reset = await invoke(settings.reset, as(s, { params: { section: "booking" } }));
  assert.equal(reset.res.body.data.removed, 2);
  assert.equal(await clinicSettings.get(s.clinic._id, "autoConfirm"), true);
});

test("overview and the clinic report stay inside the clinic and support time groupings", async () => {
  const s = await seed();
  const overview = await invoke(clinicController.overview, as(s));
  assert.equal(overview.res.body.data.months.length, 12);
  assert.equal(overview.res.body.data.hours.length, 24);
  assert.deepEqual(overview.res.body.data.weekdays.map((w) => w.key), ["1", "2", "3", "4", "5", "6", "7"]);
  assert.equal(overview.res.body.data.doctors30d[0].label, "Dr Dee Perera");

  const today = new Date().toISOString().slice(0, 10);
  const report = await invoke(reports.clinicReport, as(s, { query: { groupBy: "clinic", endDate: today } }));
  assert.equal(report.res.body.data.groupBy, "service", "clinic grouping is not offered");
  assert.equal(report.res.body.data.clinics, undefined, "other clinics are not listed");
  const days = await invoke(reports.clinicReport, as(s, { query: { groupBy: "day", startDate: today, endDate: today } }));
  assert.equal(days.res.body.data.rows.length, 1);
  const csv = await invoke(reports.clinicReport, as(s, { query: { groupBy: "weekday", format: "csv" } }));
  assert.match(csv.res.body, /"Monday"/);
});
