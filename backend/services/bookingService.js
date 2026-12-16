const mongoose = require("mongoose");
const { TimeSlot, Appointment, User, Doctor, Clinic, ClinicStaff, Service } = require("../models");
const AppError = require("../utils/AppError");
const { notifyUser } = require("./notificationService");
const clinicSettings = require("./clinicSettingsService");

const activeStatuses = ["pending", "confirmed", "arrived", "in_progress"];
// ASSUMPTION: Slot holds expire after five minutes unless a caller supplies another value.
const releaseExpiredHolds = async (now = new Date()) => {
  const result = await TimeSlot.updateMany(
    { status: "held", holdExpiresAt: { $lte: now } },
    { $set: { status: "available" }, $unset: { heldBy: 1, holdExpiresAt: 1 } },
  );
  return result.modifiedCount;
};

const holdSlot = async ({ slotId, userId, clinicId, minutes = 5 }) => {
  await releaseExpiredHolds();
  const filter = { _id: slotId, status: "available", startsAt: { $gt: new Date() } };
  if (clinicId) filter.clinicId = clinicId;
  const candidate = await TimeSlot.findOne(filter).select("doctorId clinicId");
  if (!candidate) throw new AppError("Slot is unavailable", 409);
  const [doctor, clinic] = await Promise.all([
    Doctor.exists({ _id: candidate.doctorId, isActive: true }),
    Clinic.exists({ _id: candidate.clinicId, isActive: true }),
  ]);
  if (!doctor || !clinic) throw new AppError("Doctor or clinic is inactive", 409);
  const slot = await TimeSlot.findOneAndUpdate(
    filter,
    { $set: { status: "held", heldBy: userId, holdExpiresAt: new Date(Date.now() + minutes * 60_000) } },
    { returnDocument: "after" },
  );
  if (!slot) throw new AppError("Slot is unavailable", 409);
  return slot;
};

const bookAppointment = async ({
  slotId,
  patientId,
  bookedBy,
  clinicId,
  serviceId,
  consultationType,
  reason,
  bookingSource,
  internalNotes,
}) => {
  const session = await mongoose.startSession();
  let appointment;
  let initialStatus = "confirmed";
  try {
    await session.withTransaction(async () => {
      const filter = { _id: slotId, status: "available" };
      delete filter.status;
      filter.$or = [
        { status: "available" },
        { status: "held", heldBy: bookedBy, holdExpiresAt: { $gt: new Date() } },
      ];
      if (clinicId) filter.clinicId = clinicId;
      const slot = await TimeSlot.findOneAndUpdate(
        filter,
        { $set: { status: "booked" }, $unset: { heldBy: 1, holdExpiresAt: 1 } },
        { returnDocument: "after", session },
      );
      if (!slot) throw new AppError("slot already taken", 409, "SLOT_TAKEN");
      if (slot.startsAt <= new Date()) throw new AppError("Cannot book a past slot", 422);
      const [doctor, clinic] = await Promise.all([
        Doctor.findOne({ _id: slot.doctorId, isActive: true }).session(session),
        Clinic.findOne({ _id: slot.clinicId, isActive: true }).session(session),
      ]);
      if (!doctor || !clinic) throw new AppError("Doctor or clinic is inactive", 422);
      const patient = await User.findOne({ _id: patientId, role: "patient", isActive: true }).session(session);
      if (!patient) throw new AppError("Active patient not found", 404);
      const selectedServiceId = serviceId || slot.serviceId;
      const selectedConsultationType = consultationType || "in_person";
      if (selectedServiceId) {
        const service = await Service.findOne({ _id: selectedServiceId, clinicId: slot.clinicId, isActive: true }).session(session);
        if (!service || (doctor.serviceIds.length && !doctor.serviceIds.some((id) => String(id) === String(service._id)))) {
          throw new AppError("Service is not available for this doctor and clinic", 422);
        }
        // Services saved before visit types existed allow both.
        if (service.consultationTypes?.length && !service.consultationTypes.includes(selectedConsultationType)) {
          throw new AppError(selectedConsultationType === "online" ? "This service can't be booked as a video visit" : "This service is only offered as a video visit", 422, "VISIT_TYPE_NOT_OFFERED");
        }
      }
      if (!doctor.consultationTypes.includes(selectedConsultationType)) {
        throw new AppError("Consultation type is not available for this doctor", 422);
      }
      // Clinic setting (C14): online bookings may wait for the clinic to confirm them.
      initialStatus = bookingSource === "online" && !(await clinicSettings.get(slot.clinicId, "autoConfirm")) ? "pending" : "confirmed";
      [appointment] = await Appointment.create([{
        patientId,
        doctorId: slot.doctorId,
        clinicId: slot.clinicId,
        serviceId: selectedServiceId,
        timeSlotId: slot._id,
        activeSlotKey: slot._id,
        startsAt: slot.startsAt,
        endsAt: slot.endsAt,
        consultationType: selectedConsultationType,
        reason,
        bookingSource,
        internalNotes,
        status: initialStatus,
        bookedBy,
        statusHistory: [{ status: initialStatus, at: new Date(), by: bookedBy }],
      }], { session });
      await User.updateOne({ _id: patient._id }, { $addToSet: { clinicIds: slot.clinicId } }, { session });
    });
  } catch (error) {
    if (error.code === 11000) throw new AppError("slot already taken", 409, "SLOT_TAKEN");
    throw error;
  } finally {
    await session.endSession();
  }
  const [patient, doctor, service] = await Promise.all([
    User.findById(patientId),
    Doctor.findById(appointment.doctorId).populate("userId"),
    appointment.serviceId ? Service.findById(appointment.serviceId).select("price").lean() : null,
  ]);
  const requiresPayment = Number(service?.price) > 0;
  // Paid-service bookings stay with reception until payment is confirmed; doctors are notified once paid.
  if (!requiresPayment && doctor?.userId) {
    await notifyUser(doctor.userId, {
      type: "appointment.booked",
      title: initialStatus === "pending" ? "New appointment request" : "New booking",
      body: `${patient?.name ?? "A patient"} booked ${await clinicSettings.appointmentMessage(appointment._id, "template.booked")}`,
      data: { appointmentId: appointment._id },
    });
  } else if (requiresPayment) {
    const [desk, bookedText] = await Promise.all([
      ClinicStaff.find({ clinicId: appointment.clinicId, role: "receptionist", isActive: true }).populate("userId").lean(),
      clinicSettings.appointmentMessage(appointment._id, "template.booked"),
    ]);
    await Promise.all(
      desk
        .filter((m) => m.userId && m.userId.isActive !== false && String(m.userId._id) !== String(bookedBy))
        .map((m) =>
          notifyUser(m.userId, {
            type: "appointment.payment_pending",
            title: "Unpaid booking awaiting payment",
            body: `${patient?.name ?? "A patient"} booked ${bookedText} Payment due at desk or online.`,
            data: { appointmentId: appointment._id },
          }, { external: false }),
        ),
    );
  }
  await notifyUser(patient, {
    type: "appointment.booked",
    title: initialStatus === "pending" ? "Appointment requested" : "Appointment confirmed",
    body: initialStatus === "pending"
      ? `${await clinicSettings.appointmentMessage(appointment._id, "template.booked")} The clinic will confirm it soon.`
      : await clinicSettings.appointmentMessage(appointment._id, "template.booked"),
    data: { appointmentId: appointment._id },
  });
  return appointment;
};

const cancelAppointment = async ({ appointmentId, actor, reason, clinicId, doctorId, enforcePolicy = true, requestedBy }) => {
  const session = await mongoose.startSession();
  let appointment;
  let patientId;
  try {
    await session.withTransaction(async () => {
      const filter = { _id: appointmentId, status: { $in: activeStatuses } };
      if (clinicId) filter.clinicId = clinicId;
      if (actor.role === "patient") filter.patientId = actor._id;
      if (doctorId) filter.doctorId = doctorId;
      appointment = await Appointment.findOne(filter).session(session);
      if (!appointment) throw new AppError("Active appointment not found", 404);
      patientId = appointment.patientId;
      if (enforcePolicy) {
        const cutoff = Number(await clinicSettings.get(appointment.clinicId, "cancellationCutoffHours")) || 0;
        if (appointment.startsAt.getTime() - Date.now() < cutoff * 3_600_000) {
          throw new AppError(`Cancelling online isn't possible within ${cutoff} hours of the appointment. Please call the clinic.`, 422, "WITHIN_CUTOFF");
        }
      }
      const timeSlotId = appointment.timeSlotId;
      if (timeSlotId) {
        const released = await TimeSlot.updateOne(
          { _id: timeSlotId, status: "booked" },
          { $set: { status: "available" }, $unset: { heldBy: 1, holdExpiresAt: 1 } },
          { session },
        );
        if (!released.modifiedCount) {
          throw new AppError("Appointment slot could not be released", 409);
        }
      }
      appointment.status = "cancelled";
      appointment.cancellationReason = reason;
      // Staff can record that the patient asked (phone call, at the desk); otherwise it follows the role.
      appointment.cancellationRequestedBy = actor.role === "patient"
        ? "patient"
        : actor.role === "doctor" ? "doctor" : requestedBy === "patient" ? "patient" : "clinic";
      appointment.activeSlotKey = undefined;
      appointment.timeSlotId = undefined;
      appointment.statusHistory.push({ status: "cancelled", at: new Date(), by: actor._id, note: reason });
      await appointment.save({ session });
    });
  } finally {
    await session.endSession();
  }
  const patient = await User.findById(patientId);
  const doctor = await Doctor.findById(appointment.doctorId).populate("userId");
  if (doctor?.userId) {
    await notifyUser(doctor.userId, {
      type: "appointment.cancelled",
      title: "Appointment cancelled",
      body: `${patient?.name ?? "A patient"} cancelled the appointment.`,
      data: { appointmentId: appointment._id },
    });
  }
  await notifyUser(patient, {
    type: "appointment.cancelled",
    title: "Appointment cancelled",
    body: await clinicSettings.appointmentMessage(appointment._id, "template.cancelled", { reason, fallback: `Your appointment was cancelled. Reason: ${reason}` }),
    data: { appointmentId: appointment._id },
  });
  return appointment;
};

const rescheduleAppointment = async ({ appointmentId, newSlotId, actor, clinicId, reason, allowDifferentDoctor = false }) => {
  const session = await mongoose.startSession();
  let appointment;
  let patientId;
  try {
    await session.withTransaction(async () => {
      const filter = { _id: appointmentId, status: { $in: activeStatuses } };
      if (clinicId) filter.clinicId = clinicId;
      if (actor.role === "patient") filter.patientId = actor._id;
      appointment = await Appointment.findOne(filter).session(session);
      if (!appointment) throw new AppError("Active appointment not found", 404);
      patientId = appointment.patientId;
      // Patients move their own booking only up to the clinic's cut-off, the same rule as cancelling.
      if (actor.role === "patient") {
        const cutoff = Number(await clinicSettings.get(appointment.clinicId, "cancellationCutoffHours")) || 0;
        if (appointment.startsAt.getTime() - Date.now() < cutoff * 3_600_000) {
          throw new AppError(`Changes aren't possible within ${cutoff} hours of the appointment. Please call the clinic.`, 422, "WITHIN_CUTOFF");
        }
      }
      const replacementFilter = { _id: newSlotId, status: "available" };
      if (!allowDifferentDoctor) {
        replacementFilter.doctorId = appointment.doctorId;
        replacementFilter.clinicId = appointment.clinicId;
      } else if (clinicId) {
        replacementFilter.clinicId = clinicId;
      }
      const replacement = await TimeSlot.findOneAndUpdate(
        replacementFilter,
        { $set: { status: "booked" } },
        { returnDocument: "after", session },
      );
      if (!replacement) throw new AppError("slot already taken", 409, "SLOT_TAKEN");
      const replacementDoctor = await Doctor.findOne({ _id: replacement.doctorId, isActive: true }).session(session);
      const replacementClinic = await Clinic.findOne({ _id: replacement.clinicId, isActive: true }).session(session);
      if (!replacementDoctor || !replacementClinic) throw new AppError("Replacement doctor or clinic is inactive", 422);
      if (replacement.startsAt <= new Date()) throw new AppError("Cannot reschedule to a past slot", 422);
      if (appointment.serviceId) {
        const service = await Service.findOne({ _id: appointment.serviceId, clinicId: replacement.clinicId, isActive: true }).session(session);
        if (!service || (replacementDoctor.serviceIds.length && !replacementDoctor.serviceIds.some((id) => String(id) === String(service._id)))) {
          throw new AppError("Appointment service is unavailable for the replacement doctor and clinic", 422);
        }
      }
      if (appointment.timeSlotId) {
        const released = await TimeSlot.updateOne(
          { _id: appointment.timeSlotId, status: "booked" },
          { $set: { status: "available" }, $unset: { heldBy: 1, holdExpiresAt: 1 } },
          { session },
        );
        if (!released.modifiedCount) {
          throw new AppError("Current appointment slot could not be released", 409);
        }
      }
      const oldStart = appointment.startsAt;
      appointment.timeSlotId = replacement._id;
      appointment.activeSlotKey = replacement._id;
      appointment.doctorId = replacement.doctorId;
      appointment.clinicId = replacement.clinicId;
      appointment.startsAt = replacement.startsAt;
      appointment.endsAt = replacement.endsAt;
      appointment.status = "confirmed";
      appointment.rescheduleReason = reason;
      appointment.statusHistory.push({
        status: "rescheduled",
        at: new Date(),
        by: actor._id,
        note: [reason, `From ${oldStart.toISOString()}`].filter(Boolean).join(" - "),
      });
      await appointment.save({ session });
    });
  } catch (error) {
    if (error.code === 11000) throw new AppError("slot already taken", 409, "SLOT_TAKEN");
    throw error;
  } finally {
    await session.endSession();
  }
  const patient = await User.findById(patientId);
  const doctor = await Doctor.findById(appointment.doctorId).populate("userId");
  if (doctor?.userId) {
    await notifyUser(doctor.userId, {
      type: "appointment.rescheduled",
      title: "Appointment rescheduled",
      body: `${patient?.name ?? "A patient"} moved the appointment.`,
      data: { appointmentId: appointment._id },
    });
  }
  await notifyUser(patient, {
    type: "appointment.rescheduled",
    title: "Appointment rescheduled",
    body: await clinicSettings.appointmentMessage(appointment._id, "template.rescheduled"),
    data: { appointmentId: appointment._id },
  });
  return appointment;
};

module.exports = { releaseExpiredHolds, holdSlot, bookAppointment, cancelAppointment, rescheduleAppointment };
