// Super admin: permanent deletion (decided with the product owner):
//  • Users (patients and staff) are ANONYMISED, not erased: every personal detail, the photo and all
//    sign-in data are wiped and the account is closed for good, but their appointments, visit
//    notes and payments stay (shown as "Deleted user") so clinic records, reports and totals stay
//    right.
//  • A clinic can be deleted only while it is empty (no appointments, patients or staff);
//    otherwise it can only be deactivated.
//  • Single records can be deleted: an appointment (with its payments, visit note and review), a
//    visit note, a support ticket, a chat conversation, and services or specializations nothing uses.
//  • Audit logs are never deletable; every deletion here writes one (flagged), without the deleted
//    person's details so the log doesn't undo the anonymisation.
const { param, body } = require("express-validator");
const {
  Appointment, Avatar, Clinic, ClinicStaff, ConsultationRecord, Conversation, Doctor, DoctorAvailability,
  LoginSession, Message, Notification, Payment, Review, Service, Setting, Specialization, SupportTicket, TimeSlot, User,
} = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const { writeAudit } = require("../services/auditService");

const ACTIVE = ["pending", "confirmed", "arrived", "in_progress"];
const DELETED_NAME = "Deleted user";

/** Upcoming appointments that still need the person (as patient, or as the doctor). */
const upcomingFor = async (user) => {
  const now = new Date();
  if (user.role === "patient") return Appointment.countDocuments({ patientId: user._id, status: { $in: ACTIVE }, startsAt: { $gte: now } });
  if (user.role === "doctor") {
    const doctors = await Doctor.find({ userId: user._id }).select("_id").lean();
    if (!doctors.length) return 0;
    return Appointment.countDocuments({ doctorId: { $in: doctors.map((d) => d._id) }, status: { $in: ACTIVE }, startsAt: { $gte: now } });
  }
  return 0;
};

// ---------- Users: anonymise ----------

/** What deleting this user would do, for the confirmation dialog. */
exports.userImpact = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).lean();
  if (!user || user.deletedAt) throw new AppError("User not found", 404);
  const doctors = user.role === "doctor" ? await Doctor.find({ userId: user._id }).select("_id").lean() : [];
  const asPatient = { patientId: user._id };
  const asDoctor = { doctorId: { $in: doctors.map((d) => d._id) } };
  const [appointments, records, payments, upcoming] = await Promise.all([
    Appointment.countDocuments(user.role === "doctor" ? asDoctor : asPatient),
    ConsultationRecord.countDocuments(user.role === "doctor" ? asDoctor : asPatient),
    user.role === "patient" ? Payment.countDocuments(asPatient) : 0,
    upcomingFor(user),
  ]);
  return response(res, 200, "Deletion impact", { name: user.name, role: user.role, appointments, records, payments, upcoming });
});

exports.deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user || user.deletedAt) throw new AppError("User not found", 404);
  if (String(user._id) === String(req.user._id)) throw new AppError("You can't delete your own account", 422, "SELF_DELETE");
  if (user.role === "super_admin" && (await User.countDocuments({ role: "super_admin", isActive: true, deletedAt: null })) <= 1) {
    throw new AppError("This is the last super admin. Add another super admin first.", 422, "LAST_SUPER_ADMIN");
  }
  const upcoming = await upcomingFor(user);
  if (upcoming) {
    throw new AppError(
      `This person has ${upcoming} upcoming appointment${upcoming === 1 ? "" : "s"}. Cancel or move ${upcoming === 1 ? "it" : "them"} first.`,
      409,
      "HAS_UPCOMING_APPOINTMENTS",
      { upcoming },
    );
  }

  const role = user.role;
  const now = new Date();
  // Wipe every personal detail. The document stays so old appointments, notes and payments still
  // point at "someone" (shown as "Deleted user"); nothing can sign in to it again.
  await User.updateOne(
    { _id: user._id },
    {
      $set: { name: DELETED_NAME, isActive: false, deletedAt: now, mustChangePassword: false, mfaEnabled: false, backupCodeHashes: [], clinicIds: [] },
      $unset: {
        email: "", mobile: "", nic: "", dateOfBirth: "", patientId: "", gender: "", address: "", city: "",
        alternativeMobile: "", emergencyContact: "", preferences: "", medicalNotes: "", passwordHash: "",
        otpHash: "", otpExpiresAt: "", otpPurpose: "", pendingContact: "", pendingContactField: "",
        mfaSecret: "", mfaPendingSecret: "", mfaChallengeId: "", mfaChallengeExpiresAt: "",
        lastLoginAt: "", avatarUpdatedAt: "", lockUntil: "",
      },
      $inc: { sessionVersion: 1 },
    },
  );
  await Promise.all([
    LoginSession.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: now } }),
    Avatar.deleteOne({ userId: user._id }),
    Notification.deleteMany({ userId: user._id }),
    ClinicStaff.updateMany({ userId: user._id }, { $set: { isActive: false } }),
    // A doctor's public profile goes; their past appointments keep pointing at it.
    Doctor.updateMany({ userId: user._id }, { $set: { isActive: false }, $unset: { biography: "", qualifications: "", registrationNumber: "" } }),
  ]);
  await writeAudit(req, { action: "user.deleted", entity: "User", entityId: user._id, after: { role, anonymised: true }, flagged: true });
  return response(res, 200, "User deleted. Their personal details were erased; their visit history stays as \"Deleted user\".", { id: user._id });
});

// ---------- Clinics: only when empty ----------

const clinicContents = async (clinicId) => {
  const [appointments, patients, staff, doctors] = await Promise.all([
    Appointment.countDocuments({ clinicId }),
    User.countDocuments({ role: "patient", clinicIds: clinicId, deletedAt: null }),
    ClinicStaff.countDocuments({ clinicId }),
    Doctor.countDocuments({ clinicId }),
  ]);
  return { appointments, patients, staff, doctors };
};

exports.clinicImpact = asyncHandler(async (req, res) => {
  const clinic = await Clinic.findById(req.params.id).select("name").lean();
  if (!clinic) throw new AppError("Clinic not found", 404);
  const contents = await clinicContents(clinic._id);
  const empty = Object.values(contents).every((n) => n === 0);
  return response(res, 200, "Deletion impact", { name: clinic.name, ...contents, deletable: empty });
});

exports.deleteClinic = asyncHandler(async (req, res) => {
  const clinic = await Clinic.findById(req.params.id);
  if (!clinic) throw new AppError("Clinic not found", 404);
  const contents = await clinicContents(clinic._id);
  if (Object.values(contents).some((n) => n > 0)) {
    throw new AppError(
      "Only an empty clinic can be deleted. This one has appointments, patients or staff, so deactivate it instead.",
      409,
      "CLINIC_NOT_EMPTY",
      contents,
    );
  }
  await Promise.all([
    Service.deleteMany({ clinicId: clinic._id }),
    TimeSlot.deleteMany({ clinicId: clinic._id }),
    DoctorAvailability.deleteMany({ clinicId: clinic._id }),
    Setting.deleteMany({ clinicId: clinic._id }),
    SupportTicket.deleteMany({ clinicId: clinic._id }),
    Conversation.find({ clinicId: clinic._id }).select("_id").lean().then((list) =>
      Promise.all([Message.deleteMany({ conversationId: { $in: list.map((c) => c._id) } }), Conversation.deleteMany({ clinicId: clinic._id })])),
  ]);
  await Clinic.deleteOne({ _id: clinic._id });
  await writeAudit(req, { action: "clinic.deleted", entity: "Clinic", entityId: clinic._id, before: { name: clinic.name, code: clinic.code }, flagged: true });
  return response(res, 200, "Clinic deleted", { id: clinic._id });
});

// ---------- Single records ----------

/** Find an appointment by id or 8-character booking reference, for the "Delete records" screen. */
exports.findAppointment = asyncHandler(async (req, res) => {
  const q = String(req.query.q || "").trim();
  const filter = /^[a-f0-9]{24}$/i.test(q) ? { _id: q } : { bookingReference: { $regex: `^${q.replace(/[^A-Za-z0-9-]/g, "")}`, $options: "i" } };
  if (q.length < 6) throw new AppError("Enter at least 6 characters of the booking reference", 422);
  const a = await Appointment.findOne(filter)
    .populate("patientId", "name patientId")
    .populate({ path: "doctorId", select: "userId", populate: { path: "userId", select: "name" } })
    .populate("clinicId", "name")
    .populate("serviceId", "name")
    .lean();
  if (!a) throw new AppError("No appointment with that reference", 404);
  const [payments, record, review] = await Promise.all([
    Payment.countDocuments({ appointmentId: a._id }),
    ConsultationRecord.exists({ appointmentId: a._id }),
    Review.exists({ appointmentId: a._id }),
  ]);
  return response(res, 200, "Appointment", {
    id: a._id,
    bookingReference: a.bookingReference,
    startsAt: a.startsAt,
    status: a.status,
    patient: a.patientId ? { name: a.patientId.name, patientId: a.patientId.patientId ?? null } : null,
    doctor: a.doctorId?.userId?.name ?? null,
    clinic: a.clinicId?.name ?? null,
    service: a.serviceId?.name ?? null,
    payments,
    hasRecord: Boolean(record),
    hasReview: Boolean(review),
  });
});

exports.deleteAppointment = asyncHandler(async (req, res) => {
  const a = await Appointment.findById(req.params.id);
  if (!a) throw new AppError("Appointment not found", 404);
  const [payments, records, reviews] = await Promise.all([
    Payment.deleteMany({ appointmentId: a._id }),
    ConsultationRecord.deleteMany({ appointmentId: a._id }),
    Review.deleteMany({ appointmentId: a._id }),
  ]);
  // A future slot becomes bookable again; a past one is simply let go.
  if (a.timeSlotId) {
    if (a.startsAt > new Date()) await TimeSlot.updateOne({ _id: a.timeSlotId, status: { $in: ["booked", "held"] } }, { $set: { status: "available" }, $unset: { heldBy: "", holdExpiresAt: "" } });
  }
  await Appointment.deleteOne({ _id: a._id });
  await writeAudit(req, {
    action: "appointment.deleted",
    entity: "Appointment",
    entityId: a._id,
    clinicId: a.clinicId,
    before: { bookingReference: a.bookingReference, startsAt: a.startsAt, status: a.status, payments: payments.deletedCount, visitNotes: records.deletedCount, reviews: reviews.deletedCount },
    flagged: true,
  });
  return response(res, 200, "Appointment deleted", { id: a._id });
});

exports.deleteRecord = asyncHandler(async (req, res) => {
  const record = await ConsultationRecord.findOne({ appointmentId: req.params.appointmentId });
  if (!record) throw new AppError("This appointment has no visit note", 404);
  await ConsultationRecord.deleteOne({ _id: record._id });
  await writeAudit(req, { action: "consultation_record.deleted", entity: "ConsultationRecord", entityId: record._id, after: { appointmentId: record.appointmentId }, flagged: true });
  return response(res, 200, "Visit note deleted", { id: record._id });
});

exports.listTickets = asyncHandler(async (req, res) => {
  const q = String(req.query.q || "").trim();
  const filter = q ? { $or: [{ subject: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } }, { reference: { $regex: `^${q.replace(/[^A-Za-z0-9-]/g, "")}`, $options: "i" } }] } : {};
  const items = await SupportTicket.find(filter).sort({ createdAt: -1 }).limit(25).populate("clinicId", "name").populate("createdBy", "name").lean();
  return response(res, 200, "Tickets", items.map((t) => ({
    id: t._id, reference: t.reference ?? null, subject: t.subject ?? "(no subject)", status: t.status, createdAt: t.createdAt,
    clinic: t.clinicId?.name ?? null, from: t.createdBy?.name ?? null, messages: (t.messages || []).length,
  })));
});

exports.deleteTicket = asyncHandler(async (req, res) => {
  const t = await SupportTicket.findById(req.params.id).lean();
  if (!t) throw new AppError("Ticket not found", 404);
  await SupportTicket.deleteOne({ _id: t._id });
  await writeAudit(req, { action: "support_ticket.deleted", entity: "SupportTicket", entityId: t._id, clinicId: t.clinicId, before: { reference: t.reference, messages: (t.messages || []).length }, flagged: true });
  return response(res, 200, "Ticket deleted", { id: t._id });
});

exports.listConversations = asyncHandler(async (req, res) => {
  const items = await Conversation.find({}).sort({ lastMessageAt: -1, updatedAt: -1 }).limit(25).populate("clinicId", "name").populate("participants", "name role").lean();
  const counts = await Message.aggregate([{ $match: { conversationId: { $in: items.map((c) => c._id) } } }, { $group: { _id: "$conversationId", n: { $sum: 1 } } }]);
  const byId = new Map(counts.map((c) => [String(c._id), c.n]));
  return response(res, 200, "Conversations", items.map((c) => ({
    id: c._id, subject: c.subject ?? null, clinic: c.clinicId?.name ?? null, lastMessageAt: c.lastMessageAt ?? c.updatedAt,
    people: (c.participants || []).map((p) => p.name), messages: byId.get(String(c._id)) ?? 0,
  })));
});

exports.deleteConversation = asyncHandler(async (req, res) => {
  const c = await Conversation.findById(req.params.id).lean();
  if (!c) throw new AppError("Conversation not found", 404);
  const { deletedCount } = await Message.deleteMany({ conversationId: c._id });
  await Conversation.deleteOne({ _id: c._id });
  await writeAudit(req, { action: "conversation.deleted", entity: "Conversation", entityId: c._id, clinicId: c.clinicId, before: { messages: deletedCount }, flagged: true });
  return response(res, 200, "Conversation deleted", { id: c._id });
});

/** Services and specializations nothing refers to (only these can be deleted). */
exports.listUnused = asyncHandler(async (_req, res) => {
  const [services, specs, usedServiceIds, usedBySlots, usedByDoctors, usedSpecs] = await Promise.all([
    Service.find({}).populate("clinicId", "name").lean(),
    Specialization.find({}).lean(),
    Appointment.distinct("serviceId"),
    TimeSlot.distinct("serviceId"),
    Doctor.distinct("serviceIds"),
    Doctor.distinct("specializations"),
  ]);
  const used = new Set([...usedServiceIds, ...usedBySlots, ...usedByDoctors].filter(Boolean).map(String));
  const usedSpec = new Set(usedSpecs.filter(Boolean).map(String));
  return response(res, 200, "Unused services and specializations", {
    services: services.filter((s) => !used.has(String(s._id))).map((s) => ({ id: s._id, name: s.name, clinic: s.clinicId?.name ?? null, isActive: s.isActive })),
    specializations: specs.filter((s) => !usedSpec.has(String(s._id))).map((s) => ({ id: s._id, name: s.name })),
  });
});

exports.deleteService = asyncHandler(async (req, res) => {
  const s = await Service.findById(req.params.id).lean();
  if (!s) throw new AppError("Service not found", 404);
  const inUse = await Promise.all([Appointment.exists({ serviceId: s._id }), TimeSlot.exists({ serviceId: s._id }), Doctor.exists({ serviceIds: s._id })]);
  if (inUse.some(Boolean)) throw new AppError("This service is used by doctors or appointments. Deactivate it instead.", 409, "IN_USE");
  await Service.deleteOne({ _id: s._id });
  await writeAudit(req, { action: "service.deleted", entity: "Service", entityId: s._id, clinicId: s.clinicId, before: { name: s.name }, flagged: true });
  return response(res, 200, "Service deleted", { id: s._id });
});

exports.deleteSpecialization = asyncHandler(async (req, res) => {
  const s = await Specialization.findById(req.params.id).lean();
  if (!s) throw new AppError("Specialization not found", 404);
  if (await Doctor.exists({ specializations: s._id })) throw new AppError("This specialization is used by doctors.", 409, "IN_USE");
  await Specialization.deleteOne({ _id: s._id });
  await writeAudit(req, { action: "specialization.deleted", entity: "Specialization", entityId: s._id, before: { name: s.name }, flagged: true });
  return response(res, 200, "Specialization deleted", { id: s._id });
});

const id = param("id").isMongoId();
exports.validators = {
  id: [id],
  appointmentId: [param("appointmentId").isMongoId()],
  // The person types DELETE to confirm, in the dialog and again here.
  confirm: [body("confirm").equals("DELETE").withMessage("Type DELETE to confirm")],
};
