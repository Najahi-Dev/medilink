const { Appointment, DoctorAvailability, TimeSlot, User } = require("../models");
const AppError = require("../utils/AppError");
const { writeAudit } = require("./auditService");
const { notifyUser } = require("./notificationService");

// Leave and blocked time for a doctor (screen D7), shared by the doctor and the clinic admin.
//
// If the period overlaps active appointments, the caller must choose (conflict popup):
//   • block_notify      → save the block and notify each affected patient
//   • reschedule_first  → change nothing; 409 with the affected appointments
//   • cancel_block      → change nothing; 200 with the affected appointments
// With no action and no conflicts the block is saved; with no action and conflicts → 409.

const ACTIVE = ["pending", "confirmed", "arrived"];
const ACTIONS = ["block_notify", "reschedule_first", "cancel_block"];

const findAffectedAppointments = (doctorId, start, end) => Appointment.find({
  doctorId,
  startsAt: { $lt: end },
  endsAt: { $gt: start },
  status: { $in: ACTIVE },
}).sort({ startsAt: 1 }).populate("patientId", "name patientId").lean();

const summarise = (appointments) => appointments.map((appointment) => ({
  _id: appointment._id,
  bookingReference: appointment.bookingReference,
  startsAt: appointment.startsAt,
  endsAt: appointment.endsAt,
  status: appointment.status,
  patient: appointment.patientId
    ? { _id: appointment.patientId._id, name: appointment.patientId.name, patientId: appointment.patientId.patientId }
    : null,
}));

/**
 * @returns {Promise<{ outcome: "created" | "cancelled", block?: object, affectedAppointments: object[] }>}
 */
const applyTimeOff = async ({ req, doctor, type = "block", startAt, endAt, reason, note, action }) => {
  const start = new Date(startAt);
  const end = new Date(endAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) {
    throw new AppError("Invalid time-off range", 422);
  }
  if (action && !ACTIONS.includes(action)) throw new AppError("Invalid block action", 422);

  const affected = await findAffectedAppointments(doctor._id, start, end);
  const affectedAppointments = summarise(affected);

  if (action === "cancel_block") return { outcome: "cancelled", affectedAppointments };
  if (affected.length && action !== "block_notify") {
    throw new AppError(
      "This time already has appointments. Choose whether to notify the patients or reschedule them first.",
      409,
      "SCHEDULE_CONFLICT",
      { affectedAppointments },
    );
  }

  const block = await DoctorAvailability.create({
    doctorId: doctor._id,
    clinicId: doctor.clinicId,
    type: type === "leave" ? "leave" : "block",
    startAt: start,
    endAt: end,
    reason,
    note,
  });
  // Close every free or held slot in the period so nobody can book it from now on.
  await TimeSlot.updateMany(
    { doctorId: doctor._id, startsAt: { $lt: end }, endsAt: { $gt: start }, status: { $in: ["available", "held"] } },
    { $set: { status: "blocked" }, $unset: { heldBy: 1, holdExpiresAt: 1 } },
  );

  if (affected.length) {
    const patients = await User.find({ _id: { $in: affected.map((item) => item.patientId?._id).filter(Boolean) } });
    const byId = new Map(patients.map((patient) => [String(patient._id), patient]));
    for (const appointment of affected) {
      const patient = byId.get(String(appointment.patientId?._id));
      await notifyUser(patient, {
        type: "appointment.schedule_conflict",
        title: "Doctor schedule changed",
        body: "Your doctor is unavailable at your appointment time. Please contact the clinic to choose a new time.",
        data: { appointmentId: appointment._id, reason },
      });
    }
  }

  await writeAudit(req, {
    action: `doctor.time.${block.type}`,
    entity: "DoctorAvailability",
    entityId: block._id,
    after: { block, affectedCount: affected.length },
    clinicId: doctor.clinicId,
  });
  return { outcome: "created", block, affectedAppointments };
};

module.exports = { applyTimeOff, findAffectedAppointments, TIME_OFF_ACTIONS: ACTIONS };
