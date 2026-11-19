// Reception desk (RC-1 to RC-6): day board, next free times, desk recovery, cancel "requested by",
// and the front desk answering any patient chat at its clinic.
const assert = require("node:assert/strict");
const { after, before, beforeEach, test } = require("node:test");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

process.env.APP_TIMEZONE = "Asia/Colombo";
const models = require("../models");
const auditService = require("../services/auditService");
auditService.writeAudit = async () => {};
const { configureSmsProvider } = require("../services/smsService");
const sms = [];
configureSmsProvider(async (m) => { sms.push(m); return { accepted: true }; });
const reception = require("../controllers/receptionController");
const workflow = require("../controllers/workflowController");
const { cancelAppointment } = require("../services/bookingService");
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
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_reception" });
});
beforeEach(async () => {
  sms.length = 0;
  await mongoose.connection.dropDatabase();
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

const seed = async () => {
  const clinic = await models.Clinic.create({ name: "Central", code: "CEN", timezone: "Asia/Colombo" });
  const [desk, docUser, pat] = await models.User.create([
    { name: "Desk Kumari", email: "desk@example.test", role: "receptionist" },
    { name: "Dr Dee", email: "dee@example.test", role: "doctor" },
    { name: "Pat Silva", email: "pat@example.test", mobile: "+94770001111", nic: "851234567V", dateOfBirth: new Date("1985-04-09"), role: "patient", patientId: "11112222" },
  ]);
  await models.ClinicStaff.create({ userId: desk._id, clinicId: clinic._id, role: "receptionist" });
  const doctor = await models.Doctor.create({ userId: docUser._id, clinicId: clinic._id, consultationTypes: ["in_person"] });
  return { clinic, desk, doctor, pat };
};
const as = (s, extra) => ({ user: s.desk, clinicId: s.clinic._id, ...extra });

test("day board: sessions, appointments and counts for a clinic-local day", async () => {
  const s = await seed();
  const day = "2030-01-07"; // a Monday
  await models.DoctorAvailability.create({ doctorId: s.doctor._id, clinicId: s.clinic._id, type: "weekly", dayOfWeek: 1, startTime: "09:00", endTime: "12:00" });
  await models.Appointment.create([
    { patientId: s.pat._id, doctorId: s.doctor._id, clinicId: s.clinic._id, startsAt: colombo(day, "09:00"), endsAt: colombo(day, "09:30"), status: "arrived", checkedInAt: new Date() },
    { patientId: s.pat._id, doctorId: s.doctor._id, clinicId: s.clinic._id, startsAt: colombo(day, "10:00"), endsAt: colombo(day, "10:30"), status: "confirmed" },
    // 00:15 the next day in Colombo but still 2030-01-07 in UTC: must not appear.
    { patientId: s.pat._id, doctorId: s.doctor._id, clinicId: s.clinic._id, startsAt: colombo("2030-01-08", "00:15"), status: "confirmed" },
  ]);
  const { res } = await invoke(reception.board, as(s, { query: { date: day } }));
  const data = res.body.data;
  assert.equal(data.date, day);
  assert.deepEqual(data.counts, { booked: 2, waiting: 1, arrived: 1, withDoctor: 0, completed: 0, noShow: 0, cancelled: 0 });
  assert.deepEqual(data.doctors[0].sessions, [{ startTime: "09:00", endTime: "12:00" }]);
  assert.equal(data.doctors[0].appointments[0].patient.patientId, "11112222");
});

test("next free times only offers doctors who give that visit type", async () => {
  const s = await seed();
  const t = new Date(Date.now() + 3_600_000);
  await models.TimeSlot.create({ doctorId: s.doctor._id, clinicId: s.clinic._id, startsAt: t, endsAt: new Date(t.getTime() + 1_800_000) });
  const inPerson = await invoke(reception.nextSlots, as(s, { query: { type: "in_person" } }));
  assert.equal(inPerson.res.body.data.slots.length, 1);
  assert.equal(inPerson.res.body.data.slots[0].doctor.name, "Dr Dee");
  const video = await invoke(reception.nextSlots, as(s, { query: { type: "online" } }));
  assert.equal(video.res.body.data.slots.length, 0);
});

test("desk recovery: identity check, contact change by code to the new number, resend ID", async () => {
  const s = await seed();
  const id = String(s.pat._id);
  const wrong = await invoke(reception.verifyIdentity, as(s, { params: { id }, body: { nic: "000000000V", dateOfBirth: "1985-04-09" } }));
  assert.equal(wrong.error.code, "IDENTITY_MISMATCH");
  const ok = await invoke(reception.verifyIdentity, as(s, { params: { id }, body: { nic: "851234567v", dateOfBirth: "1985-04-09" } }));
  assert.equal(ok.res.body.data.patientId, "11112222");
  assert.equal(ok.res.body.data.mobile, "•••• 1111");
  assert.ok((await models.User.findById(id)).clinicIds.some((c) => String(c) === String(s.clinic._id)), "linked to the clinic");

  await invoke(reception.sendContactCode, as(s, { params: { id }, body: { nic: "851234567V", dateOfBirth: "1985-04-09", field: "mobile", value: "077 999 8888" } }));
  const code = sms.find((m) => m.to === "0779998888").message.match(/\d{6}/)[0];
  const bad = await invoke(reception.verifyContactCode, as(s, { params: { id }, body: { field: "mobile", code: code === "000000" ? "111111" : "000000" } }));
  assert.equal(bad.error.code, "OTP_INVALID");
  const done = await invoke(reception.verifyContactCode, as(s, { params: { id }, body: { field: "mobile", code } }));
  assert.equal(done.res.body.data.mobile, "0779998888");

  const resent = await invoke(reception.resendPatientId, as(s, { params: { id }, body: { nic: "851234567V", dateOfBirth: "1985-04-09", channel: "sms" } }));
  assert.deepEqual(resent.res.body.data.sent, ["sms"]);
});

test("staff can record that the patient asked to cancel", async () => {
  const s = await seed();
  const t = new Date(Date.now() + 86_400_000);
  const slot = await models.TimeSlot.create({ doctorId: s.doctor._id, clinicId: s.clinic._id, startsAt: t, endsAt: new Date(t.getTime() + 1_800_000), status: "booked" });
  const a = await models.Appointment.create({ patientId: s.pat._id, doctorId: s.doctor._id, clinicId: s.clinic._id, timeSlotId: slot._id, startsAt: t, endsAt: slot.endsAt, status: "confirmed" });
  const cancelled = await cancelAppointment({ appointmentId: a._id, actor: s.desk, reason: "Patient phoned", clinicId: s.clinic._id, enforcePolicy: false, requestedBy: "patient" });
  assert.equal(cancelled.cancellationRequestedBy, "patient");
});

test("any receptionist can read and answer a patient chat at their clinic, and joins it", async () => {
  const s = await seed();
  const other = await models.User.create({ name: "Other Desk", email: "o@example.test", role: "receptionist" });
  const convo = await models.Conversation.create({ participants: [s.pat._id, other._id], clinicId: s.clinic._id, type: "patient_staff" });
  const sent = await invoke(workflow.sendMessage, as(s, { params: { id: String(convo._id) }, body: { body: "Hello, how can we help?" } }));
  assert.equal(sent.res.statusCode, 201);
  assert.ok((await models.Conversation.findById(convo._id)).participants.some((p) => String(p) === String(s.desk._id)));
  const adminChat = await models.Conversation.create({ participants: [other._id], clinicId: s.clinic._id, type: "admin_staff" });
  assert.equal((await invoke(workflow.listMessages, as(s, { params: { id: String(adminChat._id) } }))).error.statusCode, 404, "staff chats stay private");
});

test("colleagues lists active staff at the clinic by name and role only", async () => {
  const s = await seed();
  const [admin, gone] = await models.User.create([
    { name: "Ada Admin", email: "ada@example.test", role: "clinic_admin" },
    { name: "Gone Desk", email: "gone@example.test", role: "receptionist" },
  ]);
  await models.ClinicStaff.create([
    { userId: admin._id, clinicId: s.clinic._id, role: "clinic_admin" },
    { userId: gone._id, clinicId: s.clinic._id, role: "receptionist", isActive: false },
  ]);
  const { res } = await invoke(reception.colleagues, as(s));
  assert.deepEqual(res.body.data.items.map((i) => [i.name, i.role]), [["Ada Admin", "clinic_admin"]]);
  assert.equal(res.body.data.items[0].email, undefined, "no contact details");
});
