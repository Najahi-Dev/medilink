const assert = require("node:assert/strict");
const { test } = require("node:test");
const models = require("../models");

test("all MediLink models are exported", () => {
  const expected = [
    "User", "Specialization", "Clinic", "ClinicStaff", "Doctor", "Service",
    "DoctorAvailability", "TimeSlot", "Appointment", "Payment",
    "ConsultationRecord", "Review", "SupportTicket", "Conversation", "Message",
    "Notification", "AuditLog", "Setting", "LoginSession", "RolePermission", "Avatar", "PushSubscription",
  ];
  assert.deepEqual(Object.keys(models).sort(), expected.sort());
});

test("authentication secrets are excluded from default User queries", () => {
  for (const field of ["passwordHash", "otpHash", "mfaSecret", "mfaPendingSecret", "backupCodeHashes"]) {
    assert.equal(models.User.schema.path(field).options.select, false, `${field} should be excluded`);
  }
});

test("appointment time slots have a unique sparse index", () => {
  const index = models.Appointment.schema.indexes().find(([fields, options]) =>
    fields.timeSlotId === 1 && options.unique && options.sparse,
  );
  assert.ok(index);
});

test("appointments receive unique booking references and keep workflow metadata", () => {
  const appointment = new models.Appointment({
    patientId: "507f1f77bcf86cd799439011",
    doctorId: "507f1f77bcf86cd799439012",
    clinicId: "507f1f77bcf86cd799439013",
    startsAt: new Date(Date.now() + 60_000),
  });
  assert.ok(appointment.bookingReference);
  assert.equal(appointment.bookingSource, "online");
  assert.ok(models.Appointment.schema.path("cancellationRequestedBy"));
  assert.ok(models.Appointment.schema.path("rescheduleReason"));
});
