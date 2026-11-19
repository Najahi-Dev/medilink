// Patient portal (PT-0 to PT-8): search, doctor days, my appointments and their rules, records
// sharing, chats with clinics, request threads without internal notes, and the reschedule cut-off.
const assert = require("node:assert/strict");
const { after, before, beforeEach, test } = require("node:test");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

process.env.APP_TIMEZONE = "Asia/Colombo";
// PayHere set up, so "pay online" is offered (it isn't when any of these is missing).
Object.assign(process.env, {
  PAYHERE_MERCHANT_ID: "1211149",
  PAYHERE_MERCHANT_SECRET: "test-secret",
  PAYHERE_RETURN_URL: "http://localhost:3000/patient/payments/return",
  PAYHERE_CANCEL_URL: "http://localhost:3000/patient/payments/cancelled",
  PAYHERE_NOTIFY_URL: "http://localhost:5000/api/v1/payments/payhere/notify",
});
const models = require("../models");
const auditService = require("../services/auditService");
auditService.writeAudit = async () => {};
const { configureSmsProvider } = require("../services/smsService");
configureSmsProvider(async () => ({ accepted: true }));
const portal = require("../controllers/patientPortalController");
const { rescheduleAppointment } = require("../services/bookingService");
const { flushBackground } = require("../services/notificationService");

let replicaSet;
const invoke = async (handler, req) => {
  let error;
  const res = { statusCode: undefined, body: undefined, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
  await handler({ ip: "127.0.0.1", get: () => "test", headers: {}, params: {}, query: {}, body: {}, ...req }, res, (e) => { error = e; });
  return { res, error };
};

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ binary: { version: "8.2.6" }, replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_patient_portal" });
});
beforeEach(async () => {
  await mongoose.connection.dropDatabase();
});
after(async () => {
  await flushBackground();
  await mongoose.disconnect();
  await replicaSet.stop();
});

const hours = (n) => new Date(Date.now() + n * 3_600_000);

const seed = async () => {
  const [central, eastern] = await models.Clinic.create([
    { name: "Central", code: "CEN", city: "Colombo", timezone: "Asia/Colombo" },
    { name: "Eastern", code: "EAS", city: "Batticaloa", timezone: "Asia/Colombo" },
  ]);
  const cardio = await models.Specialization.create({ name: "Cardiology" });
  const [docA, docB, pat, desk] = await models.User.create([
    { name: "Dr Amara Silva", email: "a@example.test", role: "doctor" },
    { name: "Dr Bimal Perera", email: "b@example.test", role: "doctor" },
    { name: "Pat Fernando", email: "p@example.test", role: "patient", patientId: "12345678", dateOfBirth: new Date("1990-01-01") },
    { name: "Desk", email: "d@example.test", role: "receptionist" },
  ]);
  await models.ClinicStaff.create({ userId: desk._id, clinicId: central._id, role: "receptionist" });
  const service = await models.Service.create({ clinicId: central._id, name: "Heart check", durationMinutes: 30, price: 2500 });
  const a = await models.Doctor.create({ userId: docA._id, clinicId: central._id, specializations: [cardio._id], consultationTypes: ["in_person", "online"], languages: ["Sinhala", "English"] });
  const b = await models.Doctor.create({ userId: docB._id, clinicId: eastern._id, consultationTypes: ["in_person"] });
  await models.TimeSlot.create([
    { doctorId: a._id, clinicId: central._id, startsAt: hours(50), endsAt: hours(50.5) },
    { doctorId: a._id, clinicId: central._id, startsAt: hours(51), endsAt: hours(51.5) },
    { doctorId: b._id, clinicId: eastern._id, startsAt: hours(5), endsAt: hours(5.5) },
  ]);
  return { central, eastern, a, b, pat, desk, service, cardio };
};
const as = (s, extra) => ({ user: s.pat, ...extra });

test("find doctors: search by specialty, soonest first, fee and next times", async () => {
  const s = await seed();
  const all = (await invoke(portal.findDoctors, as(s))).res.body.data;
  assert.deepEqual(all.items.map((d) => d.name), ["Dr Bimal Perera", "Dr Amara Silva"], "soonest free time first");
  const cardio = (await invoke(portal.findDoctors, as(s, { query: { search: "cardio" } }))).res.body.data.items;
  assert.deepEqual(cardio.map((d) => d.name), ["Dr Amara Silva"]);
  assert.equal(cardio[0].feeFrom, 2500);
  assert.equal(cardio[0].nextSlots.length, 2);
  const video = (await invoke(portal.findDoctors, as(s, { query: { type: "online" } }))).res.body.data.items;
  assert.deepEqual(video.map((d) => d.name), ["Dr Amara Silva"]);
  const byService = (await invoke(portal.findDoctors, as(s, { query: { search: "heart" } }))).res.body.data.items;
  assert.deepEqual(byService.map((d) => d.name), ["Dr Amara Silva"], "a doctor with no service list offers the clinic's services");
  assert.deepEqual(all.filters.languages, ["English", "Sinhala"]);
});

test("doctor profile counts free times per clinic day; day slots stay in the future", async () => {
  const s = await seed();
  const p = (await invoke(portal.doctor, as(s, { params: { id: String(s.a._id) } }))).res.body.data;
  assert.equal(p.days.reduce((n, d) => n + d.open, 0), 2);
  assert.equal(p.services[0].name, "Heart check");
  const day = p.days.find((d) => d.open).date;
  const slots = (await invoke(portal.doctorSlots, as(s, { params: { id: String(s.a._id) }, query: { date: day } }))).res.body.data.slots;
  assert.ok(slots.length >= 1);
  await models.Doctor.updateOne({ _id: s.a._id }, { isActive: false });
  assert.equal((await invoke(portal.doctor, as(s, { params: { id: String(s.a._id) } }))).error.code, "DOCTOR_NOT_FOUND");
});

test("my appointment: cut-off rules, payable, shared record only, someone else's is hidden", async () => {
  const s = await seed();
  const soon = await models.Appointment.create({ patientId: s.pat._id, doctorId: s.a._id, clinicId: s.central._id, serviceId: s.service._id, startsAt: hours(3), endsAt: hours(3.5), status: "confirmed" });
  const later = await models.Appointment.create({ patientId: s.pat._id, doctorId: s.a._id, clinicId: s.central._id, serviceId: s.service._id, startsAt: hours(72), endsAt: hours(72.5), status: "confirmed" });
  const d1 = (await invoke(portal.appointment, as(s, { params: { id: String(soon._id) } }))).res.body.data;
  assert.deepEqual(d1.policy, { cutoffHours: 24, canCancel: false, canReschedule: false, withinCutoff: true });
  const d2 = (await invoke(portal.appointment, as(s, { params: { id: String(later._id) } }))).res.body.data;
  assert.equal(d2.policy.canCancel, true);
  assert.equal(d2.payable, true);

  const done = await models.Appointment.create({ patientId: s.pat._id, doctorId: s.a._id, clinicId: s.central._id, startsAt: hours(-48), status: "completed" });
  await models.ConsultationRecord.create({ appointmentId: done._id, doctorId: s.a._id, patientId: s.pat._id, diagnosis: "Private", status: "submitted", visibleToPatient: false });
  assert.equal((await invoke(portal.appointment, as(s, { params: { id: String(done._id) } }))).res.body.data.record, null);
  await models.ConsultationRecord.updateOne({ appointmentId: done._id }, { visibleToPatient: true });
  assert.equal((await invoke(portal.appointment, as(s, { params: { id: String(done._id) } }))).res.body.data.record.diagnosis, "Private");
  assert.equal((await invoke(portal.records, as(s))).res.body.data.items.length, 1);

  const other = await models.User.create({ name: "Other", email: "o@example.test", role: "patient" });
  assert.equal((await invoke(portal.appointment, { user: other, params: { id: String(later._id) } })).error.statusCode, 404);

  const lists = (await invoke(portal.appointments, as(s, { query: { view: "upcoming" } }))).res.body.data;
  assert.equal(lists.items.length, 2);
  assert.equal((await invoke(portal.appointments, as(s, { query: { view: "past" } }))).res.body.data.items.length, 1);
});

test("patients can't reschedule inside the cut-off", async () => {
  const s = await seed();
  const slot = await models.TimeSlot.findOne({ doctorId: s.a._id }).sort({ startsAt: 1 });
  const soon = await models.Appointment.create({ patientId: s.pat._id, doctorId: s.a._id, clinicId: s.central._id, startsAt: hours(3), status: "confirmed" });
  await assert.rejects(() => rescheduleAppointment({ appointmentId: soon._id, newSlotId: slot._id, actor: s.pat }), (e) => e.code === "WITHIN_CUTOFF");
});

test("start a chat only with a clinic I've booked at; reception is told; staff names stay private", async () => {
  const s = await seed();
  const refused = await invoke(portal.startConversation, as(s, { body: { clinicId: String(s.central._id), body: "Hi" } }));
  assert.equal(refused.error.code, "NO_BOOKING_AT_CLINIC");
  await models.Appointment.create({ patientId: s.pat._id, doctorId: s.a._id, clinicId: s.central._id, startsAt: hours(72), status: "confirmed" });
  const started = await invoke(portal.startConversation, as(s, { body: { clinicId: String(s.central._id), subject: "Parking", body: "Is there parking?" } }));
  assert.equal(started.res.statusCode, 201);
  await flushBackground();
  assert.equal(await models.Notification.countDocuments({ userId: s.desk._id, type: "chat.message" }), 1);
  const id = String(started.res.body.data.id);
  await models.Message.create({ conversationId: id, senderId: s.desk._id, body: "Yes, at the back." });
  const list = (await invoke(portal.conversations, as(s))).res.body.data.items;
  assert.equal(list[0].unread, 1);
  const thread = (await invoke(portal.conversationMessages, as(s, { params: { id } }))).res.body.data;
  assert.deepEqual(thread.items.map((m) => m.author), ["You", "Central team"]);
  assert.equal((await invoke(portal.conversations, as(s))).res.body.data.items[0].unread, 0, "opening marks read");
});

test("request detail hides internal notes and names the clinic team", async () => {
  const s = await seed();
  const t = await models.SupportTicket.create({
    createdBy: s.pat._id,
    clinicId: s.central._id,
    subject: "Billing",
    description: "Charged twice",
    messages: [{ authorId: s.desk._id, body: "Checking with accounts", internal: true }, { authorId: s.desk._id, body: "Refunded", internal: false }],
  });
  const d = (await invoke(portal.ticket, as(s, { params: { id: String(t._id) } }))).res.body.data;
  assert.deepEqual(d.messages.map((m) => [m.author, m.body]), [["Central team", "Refunded"]]);
  assert.match(d.reference, /^T-[A-Z0-9]{6}$/);
});

test("appointment QR: one code per appointment, and what a scan shows depends on who scans", async () => {
  const scan = require("../controllers/scanController");
  const s = await seed();
  const [docUser, otherDesk] = await models.User.create([
    { name: "Dr Amara Silva 2", email: "a2@example.test", role: "doctor" },
    { name: "Other desk", email: "od@example.test", role: "receptionist" },
  ]);
  await models.User.updateOne({ _id: s.pat._id }, { medicalNotes: "Allergic to penicillin", nic: "900000001V" });
  const a = await models.Appointment.create({ patientId: s.pat._id, doctorId: s.a._id, clinicId: s.central._id, serviceId: s.service._id, startsAt: hours(2), status: "confirmed" });
  const past = await models.Appointment.create({ patientId: s.pat._id, doctorId: s.b._id, clinicId: s.eastern._id, startsAt: hours(-200), status: "completed" });
  await models.ConsultationRecord.create([
    { appointmentId: past._id, doctorId: s.b._id, patientId: s.pat._id, diagnosis: "Asthma", status: "submitted" },
    { appointmentId: a._id, doctorId: s.a._id, patientId: s.pat._id, diagnosis: "Draft today", status: "draft" },
  ]);

  const qr1 = (await invoke(portal.appointmentQr, as(s, { params: { id: String(a._id) } }))).res.body.data;
  const qr2 = (await invoke(portal.appointmentQr, as(s, { params: { id: String(a._id) } }))).res.body.data;
  assert.equal(qr1.code, qr2.code, "the code is stable");
  assert.match(qr1.url, new RegExp(`/scan/${qr1.code}$`));
  assert.match(qr1.svg, /currentColor/);

  const mine = await invoke(scan.scan, { user: s.pat, params: { code: qr1.code } });
  assert.equal(String(mine.res.body.data.appointmentId), String(a._id));

  const desk = (await invoke(scan.scan, { user: s.desk, clinicId: s.central._id, params: { code: qr1.code } })).res.body.data;
  assert.equal(desk.kind, "desk");
  assert.equal(desk.patient.nic, "900000001V");
  assert.equal(desk.patient.medicalNotes, "Allergic to penicillin");
  assert.equal(desk.appointment.service.price, 2500);

  const byRef = (await invoke(scan.scan, { user: s.desk, clinicId: s.central._id, params: { code: a.bookingReference.slice(0, 8).toUpperCase() } })).res.body.data;
  assert.equal(String(byRef.appointment.id), String(a._id), "the 8-character booking reference works too");

  await models.Doctor.create({ userId: docUser._id, clinicId: s.central._id });
  const doc = (await invoke(scan.scan, { user: docUser, clinicId: s.central._id, params: { code: qr1.code } })).res.body.data;
  assert.equal(doc.kind, "doctor");
  assert.deepEqual(doc.records.map((r) => r.diagnosis), ["Asthma"], "history across MediLink; drafts never shown");
  assert.equal(doc.isMine, false);

  const elsewhere = await invoke(scan.scan, { user: otherDesk, clinicId: s.eastern._id, params: { code: qr1.code } });
  assert.equal(elsewhere.error.code, "SCAN_NOT_FOUND", "another clinic's staff see nothing");
  const stranger = await models.User.create({ name: "Stranger", email: "s@example.test", role: "patient" });
  assert.equal((await invoke(scan.scan, { user: stranger, params: { code: qr1.code } })).error.statusCode, 404);
});

test("invoice: fee, payments and what's due", async () => {
  const s = await seed();
  const a = await models.Appointment.create({ patientId: s.pat._id, doctorId: s.a._id, clinicId: s.central._id, serviceId: s.service._id, startsAt: hours(30), status: "confirmed" });
  let inv = (await invoke(portal.invoice, as(s, { params: { id: String(a._id) } }))).res.body.data;
  assert.equal(inv.total, 2500);
  assert.equal(inv.due, 2500);
  assert.match(inv.number, /^INV-[0-9A-F]{8}$/);
  await models.Payment.create({ appointmentId: a._id, patientId: s.pat._id, amount: 2500, method: "cash", status: "paid", paidAt: new Date() });
  inv = (await invoke(portal.invoice, as(s, { params: { id: String(a._id) } }))).res.body.data;
  assert.equal(inv.due, 0);
  assert.equal(inv.payments.length, 1);
});
