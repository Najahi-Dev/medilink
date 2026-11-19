// Scanning an appointment QR (or typing its code / booking reference). What comes back depends on
// who scanned it:
//  - reception or clinic admin at the appointment's clinic: the full patient and booking details;
//  - a doctor at that clinic: the patient's past medical history (submitted consultation notes);
//  - the patient who owns it: just the appointment id (the app opens their appointment).
// Anyone else gets "not found". Every staff scan is written to the audit log.
const { param, query } = require("express-validator");
const { Appointment, Clinic, ConsultationRecord, Doctor, Payment } = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const { writeAudit } = require("../services/auditService");
const { parseScanInput } = require("../services/scanService");

const dayKey = (date, timezone) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(date));
const ageOn = (dob, now = new Date()) => {
  if (!dob) return null;
  const d = new Date(dob);
  let age = now.getUTCFullYear() - d.getUTCFullYear();
  if (now.getUTCMonth() < d.getUTCMonth() || (now.getUTCMonth() === d.getUTCMonth() && now.getUTCDate() < d.getUTCDate())) age -= 1;
  return age;
};

const findScanned = async (raw, extra = {}) => {
  const parsed = parseScanInput(raw);
  if (!parsed) throw new AppError("That isn't a MediLink appointment code. Scan the QR again or type the 8-character booking reference.", 422, "BAD_SCAN");
  const filter = parsed.code ? { scanCode: parsed.code } : { bookingReference: { $regex: `^${parsed.reference}` } };
  return Appointment.findOne({ ...filter, ...extra })
    .populate("patientId", "name patientId email mobile nic dateOfBirth gender address city emergencyContact medicalNotes isActive")
    .populate({ path: "doctorId", select: "userId", populate: { path: "userId", select: "name" } })
    .populate("serviceId", "name price durationMinutes")
    .lean();
};

exports.scan = asyncHandler(async (req, res) => {
  const role = req.user.role;
  if (role === "patient") {
    const a = await findScanned(req.params.code, { patientId: req.user._id });
    if (!a) throw new AppError("Appointment not found", 404);
    return response(res, 200, "Appointment", { kind: "patient", appointmentId: a._id });
  }

  const a = await findScanned(req.params.code, { clinicId: req.clinicId });
  if (!a) {
    await writeAudit(req, { action: "appointment.scan.not_found", entity: "Appointment", clinicId: req.clinicId, after: { input: String(req.params.code).slice(0, 40) } });
    throw new AppError("No appointment at this clinic matches that code", 404, "SCAN_NOT_FOUND");
  }
  const clinic = await Clinic.findById(a.clinicId).select("name timezone").lean();
  const timezone = clinic?.timezone || "Asia/Colombo";
  const p = a.patientId;
  const appointment = {
    id: a._id,
    reference: a.bookingReference ? a.bookingReference.slice(0, 8).toUpperCase() : null,
    startsAt: a.startsAt,
    endsAt: a.endsAt ?? null,
    status: a.status,
    consultationType: a.consultationType,
    bookingSource: a.bookingSource,
    checkedInAt: a.checkedInAt ?? null,
    reason: a.reason ?? null,
    doctor: a.doctorId ? { id: a.doctorId._id, name: a.doctorId.userId?.name ?? "Doctor" } : null,
    service: a.serviceId ? { id: a.serviceId._id, name: a.serviceId.name, price: a.serviceId.price ?? 0 } : null,
  };
  const patientBasics = p ? { id: p._id, name: p.name, patientId: p.patientId ?? null, age: ageOn(p.dateOfBirth), gender: p.gender ?? null, medicalNotes: p.medicalNotes ?? null } : null;

  if (role === "doctor") {
    const me = await Doctor.findOne({ userId: req.user._id, clinicId: req.clinicId, isActive: true }).select("_id").lean();
    if (!me) throw new AppError("Doctor profile not found at this clinic", 403);
    // Past medical history: every submitted consultation note for this patient across MediLink
    // (drafts stay with the doctor writing them), newest first, with past visits at this clinic.
    const [records, visits] = await Promise.all([
      ConsultationRecord.find({ patientId: p._id, status: "submitted", appointmentId: { $ne: a._id } })
        .sort({ submittedAt: -1, createdAt: -1 })
        .limit(50)
        .populate({ path: "doctorId", select: "userId", populate: { path: "userId", select: "name" } })
        .populate({ path: "appointmentId", select: "startsAt clinicId serviceId", populate: [{ path: "clinicId", select: "name timezone" }, { path: "serviceId", select: "name" }] })
        .lean(),
      Appointment.find({ patientId: p._id, clinicId: req.clinicId, _id: { $ne: a._id }, startsAt: { $lt: new Date() } })
        .sort({ startsAt: -1 })
        .limit(20)
        .populate({ path: "doctorId", select: "userId", populate: { path: "userId", select: "name" } })
        .populate("serviceId", "name")
        .lean(),
    ]);
    await writeAudit(req, { action: "appointment.scan.history_viewed", entity: "User", entityId: p._id, clinicId: req.clinicId, after: { appointmentId: a._id, records: records.length } });
    return response(res, 200, "Medical history", {
      kind: "doctor",
      timezone,
      isMine: String(a.doctorId?._id) === String(me._id),
      appointment,
      patient: patientBasics,
      records: records.map((r) => ({
        id: r._id,
        visitAt: r.appointmentId?.startsAt ?? r.submittedAt ?? r.createdAt,
        timezone: r.appointmentId?.clinicId?.timezone || timezone,
        clinic: r.appointmentId?.clinicId?.name ?? null,
        service: r.appointmentId?.serviceId?.name ?? null,
        doctor: r.doctorId?.userId?.name ?? "Doctor",
        diagnosis: r.diagnosis ?? null,
        notes: r.notes ?? null,
        prescriptions: r.prescriptions ?? [],
        followUpAt: r.followUpAt ?? null,
      })),
      visits: visits.map((v) => ({ id: v._id, startsAt: v.startsAt, status: v.status, doctor: v.doctorId?.userId?.name ?? "Doctor", service: v.serviceId?.name ?? null, reason: v.reason ?? null })),
    });
  }

  // Reception / clinic admin: everything needed at the desk.
  const [payments, upcoming] = await Promise.all([
    Payment.find({ appointmentId: a._id }).sort({ createdAt: -1 }).lean(),
    Appointment.find({ patientId: p._id, clinicId: req.clinicId, _id: { $ne: a._id }, status: { $in: ["pending", "confirmed"] }, startsAt: { $gte: new Date() } })
      .sort({ startsAt: 1 })
      .limit(5)
      .populate({ path: "doctorId", select: "userId", populate: { path: "userId", select: "name" } })
      .lean(),
  ]);
  await writeAudit(req, { action: "appointment.scan.desk_viewed", entity: "Appointment", entityId: a._id, clinicId: req.clinicId });
  return response(res, 200, "Appointment and patient", {
    kind: "desk",
    timezone,
    today: dayKey(new Date(), timezone),
    clinic: clinic?.name ?? null,
    appointment: { ...appointment, isToday: dayKey(a.startsAt, timezone) === dayKey(new Date(), timezone) },
    patient: p
      ? {
          ...patientBasics,
          email: p.email ?? null,
          mobile: p.mobile ?? null,
          nic: p.nic ?? null,
          dateOfBirth: p.dateOfBirth ?? null,
          address: [p.address, p.city].filter(Boolean).join(", ") || null,
          emergencyContact: p.emergencyContact?.name || p.emergencyContact?.phone ? { name: p.emergencyContact.name ?? null, phone: p.emergencyContact.phone ?? null } : null,
          isActive: p.isActive !== false,
        }
      : null,
    payments: payments.map((x) => ({ id: x._id, amount: x.amount, currency: x.currency, method: x.method, status: x.status, paidAt: x.paidAt ?? null })),
    paid: payments.some((x) => x.status === "paid"),
    upcoming: upcoming.map((u) => ({ id: u._id, startsAt: u.startsAt, doctor: u.doctorId?.userId?.name ?? "Doctor" })),
  });
});

exports.validators = { scan: [param("code").isString().trim().isLength({ min: 6, max: 300 })], lookup: [query("q").isString().trim().isLength({ min: 6, max: 300 })] };
