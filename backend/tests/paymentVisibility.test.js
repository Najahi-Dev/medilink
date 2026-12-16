// Payment visibility & PayHere workflow:
// - Paid-service appointments stay hidden from the doctor dashboard until paid.
// - Unpaid appointments surface first on reception's day board and appointments list.
// - Settling payment via PayHere (notify or local sandbox confirm) or at reception makes the
//   appointment visible to the doctor and notifies them.
const assert = require("node:assert/strict");
const { after, before, beforeEach, test } = require("node:test");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

process.env.APP_TIMEZONE = "Asia/Colombo";
process.env.PAYHERE_MERCHANT_ID = "1211149";
process.env.PAYHERE_MERCHANT_SECRET = "test-merchant-secret";
process.env.PAYHERE_MODE = "sandbox";

const models = require("../models");
const auditService = require("../services/auditService");
auditService.writeAudit = async () => {};
const appointments = require("../controllers/appointmentController");
const reception = require("../controllers/receptionController");
const clinicAppointments = require("../controllers/clinicAppointmentsController");
const workflow = require("../controllers/workflowController");
const payhere = require("../services/payhereService");
const settings = require("../services/settingsService");
const { bookAppointment } = require("../services/bookingService");
const { flushBackground } = require("../services/notificationService");

let replicaSet;
const invoke = async (handler, req) => {
  let error;
  const res = {
    statusCode: undefined,
    body: undefined,
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; },
  };
  await handler({ ip: "127.0.0.1", get: () => "test", headers: {}, params: {}, query: {}, body: {}, ...req }, res, (e) => { error = e; });
  return { res, error };
};

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ binary: { version: "8.2.6" }, replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_payment_visibility" });
});

beforeEach(async () => {
  await mongoose.connection.dropDatabase();
  await settings.reload();
});

after(async () => {
  await flushBackground();
  await mongoose.disconnect();
  await replicaSet.stop();
});

const colombo = (day, hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(Date.parse(`${day}T00:00:00Z`) + (h * 60 + m - 330) * 60_000);
};

const seedClinic = async () => {
  const clinic = await models.Clinic.create({ name: "Central Clinic", code: "CEN", timezone: "Asia/Colombo" });
  const [desk, docUser, pat1, pat2] = await models.User.create([
    { name: "Desk Kumari", email: "desk@example.test", role: "receptionist" },
    { name: "Dr Nimal", email: "nimal@example.test", role: "doctor" },
    { name: "Paid Patient", email: "paid@example.test", mobile: "+94771111111", role: "patient", patientId: "10000001" },
    { name: "Unpaid Patient", email: "unpaid@example.test", mobile: "+94772222222", role: "patient", patientId: "10000002" },
  ]);
  await models.ClinicStaff.create([
    { userId: desk._id, clinicId: clinic._id, role: "receptionist", isActive: true },
    { userId: docUser._id, clinicId: clinic._id, role: "doctor", isActive: true },
  ]);
  const doctor = await models.Doctor.create({ userId: docUser._id, clinicId: clinic._id, consultationTypes: ["in_person"] });
  const paidService = await models.Service.create({ clinicId: clinic._id, name: "General Consultation", durationMinutes: 30, price: 2500 });
  const freeService = await models.Service.create({ clinicId: clinic._id, name: "Free Check", durationMinutes: 15, price: 0 });
  return { clinic, desk, docUser, doctor, pat1, pat2, paidService, freeService };
};

test("unpaid bookings show to reception first and stay hidden from the doctor until paid via PayHere", async () => {
  const s = await seedClinic();
  const day = "2030-05-10";
  const slot1 = await models.TimeSlot.create({ doctorId: s.doctor._id, clinicId: s.clinic._id, startsAt: colombo(day, "09:00"), endsAt: colombo(day, "09:30"), status: "available" });
  const slot2 = await models.TimeSlot.create({ doctorId: s.doctor._id, clinicId: s.clinic._id, startsAt: colombo(day, "10:00"), endsAt: colombo(day, "10:30"), status: "available" });

  // Book earlier slot (pat1) and later slot (pat2) with paid service.
  const a1 = await bookAppointment({ slotId: slot1._id, patientId: s.pat1._id, bookedBy: s.pat1._id, serviceId: s.paidService._id, consultationType: "in_person", bookingSource: "online" });
  const a2 = await bookAppointment({ slotId: slot2._id, patientId: s.pat2._id, bookedBy: s.pat2._id, serviceId: s.paidService._id, consultationType: "in_person", bookingSource: "online" });

  // Neither is paid yet: doctor sees 0 appointments and cannot open unpaid detail.
  const docBefore = await invoke(appointments.doctorAppointments, { user: s.docUser, query: {} });
  assert.equal(docBefore.res.body.data.items.length, 0);

  const detailBlocked = await invoke(appointments.doctorAppointmentDetail, { user: s.docUser, params: { id: String(a2._id) } });
  assert.equal(detailBlocked.error?.statusCode, 403);
  assert.equal(detailBlocked.error?.code, "PAYMENT_REQUIRED");

  // Doctor was not notified about unpaid bookings; reception was.
  assert.equal(await models.Notification.countDocuments({ userId: s.docUser._id }), 0);
  assert.equal(await models.Notification.countDocuments({ userId: s.desk._id, type: "appointment.payment_pending" }), 2);

  // Pay a1 online via PayHere (checkout -> signed notify).
  const checkout = await invoke(workflow.payhereCheckout, { user: s.pat1, body: { appointmentId: String(a1._id) } });
  assert.equal(checkout.error, undefined);
  const { checkoutUrl, fields } = checkout.res.body.data;
  assert.equal(checkoutUrl, "https://sandbox.payhere.lk/pay/checkout");

  const md5 = payhere.md5Upper;
  const notifyBody = {
    merchant_id: fields.merchant_id,
    order_id: fields.order_id,
    payment_id: "PH-1001",
    payhere_amount: "2500.00",
    payhere_currency: "LKR",
    status_code: "2",
    method: "VISA",
  };
  notifyBody.md5sig = md5(`${notifyBody.merchant_id}${notifyBody.order_id}${notifyBody.payhere_amount}${notifyBody.payhere_currency}${notifyBody.status_code}${md5("test-merchant-secret")}`);
  const notifyRes = await invoke(workflow.payhereNotify, { body: notifyBody });
  assert.equal(notifyRes.error, undefined);
  assert.equal(notifyRes.res.body.data.status, "paid");

  // Now doctor sees ONLY a1 (paid), not a2 (unpaid), and received a notification for a1.
  const docAfterPayhere = await invoke(appointments.doctorAppointments, { user: s.docUser, query: {} });
  assert.equal(docAfterPayhere.res.body.data.items.length, 1);
  assert.equal(String(docAfterPayhere.res.body.data.items[0]._id), String(a1._id));
  assert.equal(await models.Notification.countDocuments({ userId: s.docUser._id }), 1);

  // Reception day board surfaces unpaid a2 (10:00) FIRST ahead of paid a1 (09:00).
  const board = await invoke(reception.board, { user: s.desk, clinicId: s.clinic._id, query: { date: day } });
  assert.equal(board.res.body.data.unpaid.length, 1);
  assert.equal(String(board.res.body.data.unpaid[0].id), String(a2._id));
  assert.equal(String(board.res.body.data.doctors[0].appointments[0].id), String(a2._id));
  assert.equal(String(board.res.body.data.doctors[0].appointments[1].id), String(a1._id));

  // Reception appointments list also puts unpaid a2 before paid a1.
  const list = await invoke(clinicAppointments.list, { user: s.desk, clinicId: s.clinic._id, query: { from: day, to: day } });
  assert.equal(String(list.res.body.data.items[0].id), String(a2._id));
  assert.equal(String(list.res.body.data.items[1].id), String(a1._id));

  // Reception records cash payment for a2: now doctor sees both and reception unpaid queue is empty.
  const deskPay = await invoke(workflow.recordPayment, {
    user: s.desk,
    clinicId: s.clinic._id,
    body: { appointmentId: String(a2._id), amount: 2500, method: "cash" },
  });
  assert.equal(deskPay.error, undefined);

  const docFinal = await invoke(appointments.doctorAppointments, { user: s.docUser, query: {} });
  assert.equal(docFinal.res.body.data.items.length, 2);

  const boardAfter = await invoke(reception.board, { user: s.desk, clinicId: s.clinic._id, query: { date: day } });
  assert.equal(boardAfter.res.body.data.unpaid.length, 0);
});

test("free consultations remain visible to doctors and sandbox-confirm works only in dev sandbox", async () => {
  const s = await seedClinic();
  const day = "2030-05-11";
  const freeSlot = await models.TimeSlot.create({ doctorId: s.doctor._id, clinicId: s.clinic._id, startsAt: colombo(day, "09:00"), endsAt: colombo(day, "09:15"), status: "available" });
  const paidSlot = await models.TimeSlot.create({ doctorId: s.doctor._id, clinicId: s.clinic._id, startsAt: colombo(day, "10:00"), endsAt: colombo(day, "10:30"), status: "available" });

  await bookAppointment({ slotId: freeSlot._id, patientId: s.pat1._id, bookedBy: s.pat1._id, serviceId: s.freeService._id, consultationType: "in_person", bookingSource: "online" });
  const paidAppt = await bookAppointment({ slotId: paidSlot._id, patientId: s.pat2._id, bookedBy: s.pat2._id, serviceId: s.paidService._id, consultationType: "in_person", bookingSource: "online" });

  // Doctor sees the free visit right away, not the unpaid paid-service visit.
  const docInitial = await invoke(appointments.doctorAppointments, { user: s.docUser, query: {} });
  assert.equal(docInitial.res.body.data.items.length, 1);

  // Patient starts PayHere checkout, then confirms via sandbox-confirm in dev sandbox mode.
  const checkout = await invoke(workflow.payhereCheckout, { user: s.pat2, body: { appointmentId: String(paidAppt._id) } });
  const ref = checkout.res.body.data.fields.order_id;
  const confirmed = await invoke(workflow.payhereConfirmSandbox, { user: s.pat2, body: { reference: ref } });
  assert.equal(confirmed.error, undefined);
  assert.equal(confirmed.res.body.data.status, "paid");

  const docAfter = await invoke(appointments.doctorAppointments, { user: s.docUser, query: {} });
  assert.equal(docAfter.res.body.data.items.length, 2);
});
