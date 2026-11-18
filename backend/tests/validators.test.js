const assert = require("node:assert/strict");
const { test } = require("node:test");
const auth = require("../controllers/authController");
const appointments = require("../controllers/appointmentController");

test("patient registration rejects an invalid Patient contact number", async () => {
  const request = { body: { name: "Test Patient", email: "person@example.com", nic: "AB12345", mobile: "abc", dateOfBirth: "1990-01-01" } };
  await Promise.all(auth.validators.patientRegister.map((validator) => validator.run(request)));
  const { validationResult } = require("express-validator");
  assert.equal(validationResult(request).isEmpty(), false);
});

test("weekly availability validation requires day and valid clinic clock times", async () => {
  const request = { body: { doctorId: "507f1f77bcf86cd799439011", type: "weekly", dayOfWeek: 7, startTime: "8am", endTime: "17:00" } };
  await Promise.all(appointments.validators.availability.map((validator) => validator.run(request)));
  const { validationResult } = require("express-validator");
  assert.equal(validationResult(request).isEmpty(), false);
});

test("appointment booking validation limits booking source and reason fields", async () => {
  const request = {
    body: {
      slotId: "507f1f77bcf86cd799439011",
      bookingSource: "imported",
      reason: "A".repeat(1001),
    },
  };
  await Promise.all(appointments.validators.book.map((validator) => validator.run(request)));
  const { validationResult } = require("express-validator");
  assert.equal(validationResult(request).isEmpty(), false);
});
