const assert = require("node:assert/strict");
const { after, before, beforeEach, test } = require("node:test");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const speakeasy = require("speakeasy");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

process.env.JWT_ACCESS_SECRET = "test-only-jwt-secret-with-at-least-32-characters";
process.env.JWT_REFRESH_SECRET = "test-only-refresh-secret-with-at-least-32-characters";

const models = require("../models");
const auditService = require("../services/auditService");
const notificationService = require("../services/notificationService");
auditService.writeAudit = async () => {};
notificationService.notifyUser = async () => {};

const authController = require("../controllers/authController");
const masterController = require("../controllers/masterController");
const appointmentController = require("../controllers/appointmentController");
const workflowController = require("../controllers/workflowController");
const clinicScope = require("../middleware/clinicScope");

let replicaSet;

const invoke = async (handler, req) => {
  let error;
  let continued = false;
  const res = {
    statusCode: undefined,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  await handler(req, res, (nextError) => {
    error = nextError;
    continued = !nextError;
  });
  return { res, error, continued };
};

const makeClinic = (overrides = {}) => models.Clinic.create({
  name: "Regression Clinic",
  code: `R${new mongoose.Types.ObjectId().toString().slice(-6)}`,
  ...overrides,
});

const makeUser = (role, overrides = {}) => models.User.create({
  name: `${role} user`,
  role,
  ...overrides,
});

const makeAppointment = (clinicId, doctorId, patientId, slotId, overrides = {}) =>
  models.Appointment.create({
    clinicId,
    doctorId,
    patientId,
    timeSlotId: slotId,
    activeSlotKey: slotId,
    startsAt: new Date("2027-01-02T10:00:00.000Z"),
    endsAt: new Date("2027-01-02T10:30:00.000Z"),
    status: "confirmed",
    ...overrides,
  });

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({
    binary: { version: "8.2.6" },
    replSet: { count: 1 },
  });
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_regression" });
});

beforeEach(async () => {
  await mongoose.connection.dropDatabase();
});

after(async () => {
  await mongoose.disconnect();
  await replicaSet.stop();
});

test("doctor cancellation releases only the assigned slot and persists actor/reason metadata", async () => {
  const clinic = await makeClinic();
  const patient = await makeUser("patient", { patientId: "12345678" });
  const doctorUser = await makeUser("doctor");
  const doctor = await models.Doctor.create({ userId: doctorUser._id, clinicId: clinic._id });
  const otherDoctorUser = await makeUser("doctor");
  const otherDoctor = await models.Doctor.create({ userId: otherDoctorUser._id, clinicId: clinic._id });
  const startsAt = new Date("2027-01-02T10:00:00.000Z");
  const slot = await models.TimeSlot.create({
    doctorId: doctor._id,
    clinicId: clinic._id,
    startsAt,
    endsAt: new Date(startsAt.getTime() + 30 * 60_000),
    status: "booked",
  });
  const unrelatedSlot = await models.TimeSlot.create({
    doctorId: otherDoctor._id,
    clinicId: clinic._id,
    startsAt: new Date(startsAt.getTime() + 60 * 60_000),
    endsAt: new Date(startsAt.getTime() + 90 * 60_000),
    status: "booked",
  });
  const appointment = await makeAppointment(clinic._id, doctor._id, patient._id, slot._id, {
    bookingSource: "phone",
    reason: "Follow-up",
  });
  const unrelatedAppointment = await makeAppointment(
    clinic._id,
    otherDoctor._id,
    patient._id,
    unrelatedSlot._id,
  );

  const cancellation = await invoke(appointmentController.cancel, {
    params: { id: String(appointment._id) },
    body: { reason: "Doctor requested cancellation" },
    user: doctorUser,
  });
  assert.equal(cancellation.error, undefined);
  assert.equal(cancellation.res.statusCode, 200);
  const cancelled = cancellation.res.body.data;

  assert.equal(cancelled.status, "cancelled");
  assert.equal(cancelled.cancellationRequestedBy, "doctor");
  assert.equal(cancelled.cancellationReason, "Doctor requested cancellation");
  assert.equal(cancelled.timeSlotId, undefined);
  assert.ok(cancelled.bookingReference);
  assert.equal(cancelled.bookingSource, "phone");
  assert.equal(cancelled.reason, "Follow-up");
  assert.equal((await models.TimeSlot.findById(slot._id)).status, "available");
  assert.equal((await models.TimeSlot.findById(unrelatedSlot._id)).status, "booked");

  const crossDoctorCancellation = await invoke(appointmentController.cancel, {
    params: { id: String(unrelatedAppointment._id) },
    body: { reason: "Attempt cross-doctor cancellation" },
    user: doctorUser,
  });
  assert.equal(crossDoctorCancellation.error?.statusCode, 404);
  assert.equal((await models.Appointment.findById(unrelatedAppointment._id)).status, "confirmed");
});

test("doctor status transitions allow confirmation and completion in order", async () => {
  const clinic = await makeClinic();
  const doctorUser = await makeUser("doctor");
  const patient = await makeUser("patient", { patientId: "12345681" });
  const doctor = await models.Doctor.create({ userId: doctorUser._id, clinicId: clinic._id });
  const appointment = await makeAppointment(clinic._id, doctor._id, patient._id, undefined, {
    status: "pending",
  });

  for (const status of ["confirmed", "arrived", "in_progress", "completed"]) {
    const transition = await invoke(appointmentController.changeStatus, {
      params: { id: String(appointment._id) },
      body: { status },
      user: doctorUser,
    });
    assert.equal(transition.error, undefined, `transition to ${status}`);
    assert.equal(transition.res.body.data.status, status);
  }
});

test("patient cancellation enforces the cutoff and frees an eligible slot", async () => {
  const clinic = await makeClinic();
  const patient = await makeUser("patient", { patientId: "12345682" });
  const doctorUser = await makeUser("doctor");
  const doctor = await models.Doctor.create({ userId: doctorUser._id, clinicId: clinic._id });
  const nearStart = new Date(Date.now() + 12 * 60 * 60_000);
  const nearSlot = await models.TimeSlot.create({
    doctorId: doctor._id,
    clinicId: clinic._id,
    startsAt: nearStart,
    endsAt: new Date(nearStart.getTime() + 30 * 60_000),
    status: "booked",
  });
  const eligibleStart = new Date(Date.now() + 48 * 60 * 60_000);
  const eligibleSlot = await models.TimeSlot.create({
    doctorId: doctor._id,
    clinicId: clinic._id,
    startsAt: eligibleStart,
    endsAt: new Date(eligibleStart.getTime() + 30 * 60_000),
    status: "booked",
  });
  const restrictedAppointment = await makeAppointment(
    clinic._id,
    doctor._id,
    patient._id,
    nearSlot._id,
    { startsAt: nearStart, endsAt: nearSlot.endsAt },
  );
  const eligibleAppointment = await makeAppointment(
    clinic._id,
    doctor._id,
    patient._id,
    eligibleSlot._id,
    { startsAt: eligibleStart, endsAt: eligibleSlot.endsAt },
  );

  const restrictedCancellation = await invoke(appointmentController.cancel, {
    params: { id: String(restrictedAppointment._id) },
    body: { reason: "Patient request" },
    user: patient,
  });
  assert.equal(restrictedCancellation.error?.statusCode, 422);
  assert.equal((await models.TimeSlot.findById(nearSlot._id)).status, "booked");

  const eligibleCancellation = await invoke(appointmentController.cancel, {
    params: { id: String(eligibleAppointment._id) },
    body: { reason: "Patient request" },
    user: patient,
  });
  assert.equal(eligibleCancellation.error, undefined);
  assert.equal(eligibleCancellation.res.body.data.status, "cancelled");
  assert.equal((await models.TimeSlot.findById(eligibleSlot._id)).status, "available");
});

test("successful TOTP consumes its MFA challenge and replay is rejected", async () => {
  const secret = speakeasy.generateSecret().base32;
  const jti = new mongoose.Types.ObjectId().toString();
  const user = await makeUser("super_admin", {
    email: "admin@example.test",
    mfaEnabled: true,
    mfaSecret: secret,
    mfaChallengeId: jti,
    mfaChallengeExpiresAt: new Date(Date.now() + 5 * 60_000),
  });
  const challengeToken = jwt.sign({
    sub: String(user._id),
    purpose: "mfa_challenge",
    sv: user.sessionVersion,
    jti,
  }, process.env.JWT_ACCESS_SECRET, { expiresIn: "5m" });
  const code = speakeasy.totp({ secret, encoding: "base32" });
  const request = {
    body: { challengeToken, code },
    ip: "127.0.0.1",
    get: () => "regression-test",
  };

  const first = await invoke(authController.verifyMfaLogin, request);
  assert.equal(first.error, undefined);
  assert.equal(first.res.statusCode, 200);
  assert.ok(first.res.body.data.accessToken);

  const replay = await invoke(authController.verifyMfaLogin, request);
  assert.equal(replay.error?.statusCode, 401);
  assert.match(replay.error.message, /Invalid MFA challenge/);
  assert.equal(await models.LoginSession.countDocuments({ userId: user._id }), 1);
});

test("clinic and user reactivation restore only eligible doctor accounts and staff memberships", async () => {
  const inactiveClinic = await makeClinic({ isActive: false });
  const doctorUser = await makeUser("doctor", { isActive: false, disabledByClinic: true });
  const doctor = await models.Doctor.create({
    userId: doctorUser._id,
    clinicId: inactiveClinic._id,
    isActive: false,
    disabledByClinic: true,
  });
  await models.ClinicStaff.create({
    userId: doctorUser._id,
    clinicId: inactiveClinic._id,
    role: "doctor",
    isActive: false,
    disabledByClinic: true,
  });

  const clinicActivation = await invoke(masterController.setClinicActive, {
    params: { id: String(inactiveClinic._id) },
    body: { isActive: true },
    user: { _id: new mongoose.Types.ObjectId(), role: "super_admin" },
  });
  assert.equal(clinicActivation.error, undefined);
  assert.equal((await models.Clinic.findById(inactiveClinic._id)).isActive, true);
  assert.equal((await models.Doctor.findById(doctor._id)).isActive, true);
  assert.equal((await models.User.findById(doctorUser._id)).isActive, true);
  assert.equal((await models.User.findById(doctorUser._id)).disabledByClinic, false);
  assert.equal((await models.ClinicStaff.findOne({ userId: doctorUser._id })).isActive, true);

  const activeClinic = await makeClinic({ code: "ACTIVE1" });
  const secondInactiveClinic = await makeClinic({ isActive: false, code: "INACTIVE1" });
  const receptionist = await makeUser("receptionist", { isActive: false });
  await models.ClinicStaff.create([
    { userId: receptionist._id, clinicId: activeClinic._id, role: "receptionist", isActive: false },
    { userId: receptionist._id, clinicId: secondInactiveClinic._id, role: "receptionist", isActive: false },
  ]);
  const staffActivation = await invoke(masterController.setUserActive, {
    params: { id: String(receptionist._id) },
    body: { isActive: true },
    user: { _id: new mongoose.Types.ObjectId(), role: "super_admin" },
  });
  assert.equal(staffActivation.error, undefined);
  assert.equal((await models.User.findById(receptionist._id)).isActive, true);
  assert.equal((await models.ClinicStaff.findOne({ userId: receptionist._id, clinicId: activeClinic._id })).isActive, true);
  assert.equal((await models.ClinicStaff.findOne({ userId: receptionist._id, clinicId: secondInactiveClinic._id })).isActive, false);
});

test("doctor clinic scope blocks cross-clinic ticket replies and conversation creation", async () => {
  const ownClinic = await makeClinic();
  const otherClinic = await makeClinic();
  const doctorUser = await makeUser("doctor");
  await models.ClinicStaff.create({
    userId: doctorUser._id,
    clinicId: ownClinic._id,
    role: "doctor",
    isActive: true,
  });
  const scopeRequest = { user: doctorUser, params: {} };
  const scope = await invoke(clinicScope, scopeRequest);
  assert.equal(scope.error, undefined);
  assert.equal(scopeRequest.clinicId.toString(), ownClinic._id.toString());

  const patient = await makeUser("patient", { patientId: "12345679" });
  const ticket = await models.SupportTicket.create({
    createdBy: patient._id,
    clinicId: otherClinic._id,
    subject: "Other clinic request",
    description: "Do not expose this ticket",
  });
  const reply = await invoke(workflowController.replyTicket, {
    params: { id: String(ticket._id) },
    body: { body: "Unauthorized reply" },
    user: doctorUser,
    clinicId: ownClinic._id,
  });
  assert.equal(reply.error?.statusCode, 404);
  assert.equal((await models.SupportTicket.findById(ticket._id)).messages.length, 0);

  const otherClinicStaff = await makeUser("receptionist");
  await models.ClinicStaff.create({
    userId: otherClinicStaff._id,
    clinicId: otherClinic._id,
    role: "receptionist",
    isActive: true,
  });
  const conversation = await invoke(workflowController.createConversation, {
    body: { clinicId: String(otherClinic._id), participantIds: [String(otherClinicStaff._id)] },
    user: doctorUser,
    clinicId: ownClinic._id,
  });
  assert.equal(conversation.error?.statusCode, 403);
  assert.equal(await models.Conversation.countDocuments(), 0);
});

test("doctor appointment listing and availability writes are restricted to the assigned doctor", async () => {
  const clinic = await makeClinic();
  const doctorUser = await makeUser("doctor");
  const otherDoctorUser = await makeUser("doctor");
  const patient = await makeUser("patient", { name: "Alice Example", patientId: "12345680" });
  const doctor = await models.Doctor.create({ userId: doctorUser._id, clinicId: clinic._id });
  const otherDoctor = await models.Doctor.create({ userId: otherDoctorUser._id, clinicId: clinic._id });
  await makeAppointment(clinic._id, doctor._id, patient._id, undefined, { startsAt: new Date("2027-01-02T10:00:00Z") });
  await makeAppointment(clinic._id, otherDoctor._id, patient._id, undefined, { startsAt: new Date("2027-01-02T11:00:00Z") });

  const appointments = await invoke(appointmentController.doctorAppointments, {
    user: doctorUser,
    query: {
      status: "confirmed",
      startDate: "2027-01-01",
      endDate: "2027-01-03",
      patientSearch: "Alice",
    },
  });
  assert.equal(appointments.error, undefined);
  assert.equal(appointments.res.body.data.items.length, 1);
  assert.equal(String(appointments.res.body.data.items[0].doctorId), String(doctor._id));

  const availability = await invoke(appointmentController.saveAvailability, {
    user: doctorUser,
    clinicId: clinic._id,
    body: {
      doctorId: String(doctor._id),
      type: "weekly",
      dayOfWeek: 1,
      startTime: "09:00",
      endTime: "12:00",
    },
  });
  assert.equal(availability.error, undefined);
  assert.equal(String(availability.res.body.data.doctorId), String(doctor._id));

  const otherSchedule = await invoke(appointmentController.saveAvailability, {
    user: doctorUser,
    clinicId: clinic._id,
    body: {
      doctorId: String(otherDoctor._id),
      type: "weekly",
      dayOfWeek: 2,
      startTime: "09:00",
      endTime: "12:00",
    },
  });
  assert.equal(otherSchedule.error?.statusCode, 404);
  assert.equal(await models.DoctorAvailability.countDocuments(), 1);
});
