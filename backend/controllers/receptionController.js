// Reception desk (RC-1, RC-3, RC-4) for the receptionist's (or clinic admin's) own clinic, in
// clinic time: the day board, what can be booked, the next free times for a walk-in, and Patient ID
// recovery at the desk (identity check, contact change with a code to the new contact, resend ID).
const { body, param, query } = require("express-validator");
const { Appointment, Clinic, ClinicStaff, Doctor, DoctorAvailability, Payment, Service, TimeSlot, User } = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const { writeAudit, APP_TIMEZONE } = require("../services/auditService");
const { sendEmail } = require("../services/emailService");
const { sendSms, smsEnabled } = require("../services/smsService");
const { runInBackground } = require("../services/notificationService");
const { clinicToday, toDateWithMinutes } = require("../utils/schedule");
const { sendOtp, checkOtp } = require("./authController");

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const dayKey = (d) => new Date(d).toISOString().slice(0, 10);
const addDays = (key, n) => {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return dayKey(d);
};
const clinicOf = async (req) => {
  const clinic = await Clinic.findById(req.clinicId).lean();
  if (!clinic) throw new AppError("Clinic not found", 404);
  return { clinic, timezone: clinic.timezone || APP_TIMEZONE };
};
const typesOf = (service) => (service.consultationTypes?.length ? service.consultationTypes : ["in_person", "online"]);
const offers = (doctor, serviceId) => !doctor.serviceIds?.length || doctor.serviceIds.some((id) => String(id) === String(serviceId));

// ---------------------------------------------------------------------------------------------
// RC-1 Day board
// ---------------------------------------------------------------------------------------------

exports.board = asyncHandler(async (req, res) => {
  const { clinic, timezone } = await clinicOf(req);
  const today = dayKey(clinicToday(timezone));
  const date = DAY.test(req.query.date || "") ? req.query.date : today;
  const start = toDateWithMinutes(new Date(`${date}T00:00:00Z`), 0, timezone);
  const end = toDateWithMinutes(new Date(`${addDays(date, 1)}T00:00:00Z`), 0, timezone);
  const dayOfWeek = new Date(`${date}T00:00:00Z`).getUTCDay();
  const closed = (clinic.holidays || []).some((h) => dayKey(h) === date);
  const hours = (clinic.openingHours || []).find((h) => Number(h.dayOfWeek) === dayOfWeek);

  const doctors = await Doctor.find({ clinicId: clinic._id, isActive: true }).populate("userId", "name").lean();
  const ids = doctors.map((d) => d._id);
  const [rules, timeOff, appointments] = await Promise.all([
    DoctorAvailability.find({ doctorId: { $in: ids }, type: "weekly", dayOfWeek, isActive: true }).sort({ startTime: 1 }).lean(),
    DoctorAvailability.find({ doctorId: { $in: ids }, type: { $in: ["leave", "block"] }, isActive: true, startAt: { $lt: end }, endAt: { $gt: start } }).lean(),
    Appointment.find({ clinicId: clinic._id, startsAt: { $gte: start, $lt: end }, status: { $ne: "rescheduled" } })
      .sort({ startsAt: 1 })
      .populate("patientId", "name patientId")
      .populate("serviceId", "name price")
      .lean(),
  ]);
  const applies = (r) => (!r.effectiveFrom || new Date(date) >= new Date(dayKey(r.effectiveFrom))) && (!r.effectiveTo || new Date(date) <= new Date(r.effectiveTo));
  const doctorNameById = new Map(doctors.map((d) => [String(d._id), d.userId?.name ?? "Doctor"]));
  const settledPayments = appointments.length
    ? await Payment.aggregate([
        { $match: { appointmentId: { $in: appointments.map((a) => a._id) }, status: { $in: ["paid", "refunded"] } } },
        { $sort: { updatedAt: -1, createdAt: -1 } },
        { $group: { _id: "$appointmentId", status: { $first: "$status" }, amount: { $first: "$amount" }, currency: { $first: "$currency" }, method: { $first: "$method" }, paidAt: { $first: "$paidAt" } } },
      ])
    : [];
  const paymentByAppointment = new Map(
    settledPayments.map((r) => [String(r._id), { status: r.status, amount: r.amount, currency: r.currency, method: r.method, paidAt: r.paidAt ?? null }]),
  );
  const present = (a) => {
    const price = Number(a.serviceId?.price ?? 0);
    const settled = paymentByAppointment.get(String(a._id));
    const payment = settled ?? (price > 0
      ? { status: "unpaid", amount: price, currency: "LKR", method: null, paidAt: null }
      : { status: "paid", amount: 0, currency: "LKR", method: null, paidAt: null });
    return {
      id: a._id,
      startsAt: a.startsAt,
      endsAt: a.endsAt ?? null,
      status: a.status,
      consultationType: a.consultationType,
      bookingSource: a.bookingSource,
      checkedInAt: a.checkedInAt ?? null,
      patient: a.patientId ? { id: a.patientId._id, name: a.patientId.name, patientId: a.patientId.patientId ?? null } : null,
      service: a.serviceId ? { name: a.serviceId.name, price } : null,
      doctorId: a.doctorId,
      doctorName: doctorNameById.get(String(a.doctorId)) ?? "Doctor",
      payment,
      requiresPayment: price > 0 && payment.status === "unpaid",
    };
  };
  const ACTIVE_STATUSES = ["pending", "confirmed", "arrived", "in_progress"];
  const receptionOrder = (a, b) => {
    const rank = (x) => {
      if (!ACTIVE_STATUSES.includes(x.status)) return 2;
      return x.requiresPayment ? 0 : 1;
    };
    return rank(a) - rank(b) || new Date(a.startsAt) - new Date(b.startsAt);
  };
  const presented = appointments.map(present);
  const unpaid = presented.filter((a) => ACTIVE_STATUSES.includes(a.status) && a.requiresPayment);
  const count = (statuses) => appointments.filter((a) => statuses.includes(a.status)).length;
  const columns = doctors
    .map((d) => ({
      id: d._id,
      name: d.userId?.name ?? "Doctor",
      sessions: rules.filter((r) => String(r.doctorId) === String(d._id) && applies(r)).map((r) => ({ startTime: r.startTime, endTime: r.endTime })),
      timeOff: timeOff.filter((t) => String(t.doctorId) === String(d._id)).map((t) => ({ type: t.type, startAt: t.startAt, endAt: t.endAt, reason: t.reason ?? null })),
      appointments: presented.filter((a) => String(a.doctorId) === String(d._id)).sort(receptionOrder),
    }))
    .sort((a, b) => {
      const aUnpaid = a.appointments.filter((x) => ACTIVE_STATUSES.includes(x.status) && x.requiresPayment).length;
      const bUnpaid = b.appointments.filter((x) => ACTIVE_STATUSES.includes(x.status) && x.requiresPayment).length;
      return bUnpaid - aUnpaid || b.appointments.length - a.appointments.length || a.name.localeCompare(b.name);
    });

  return response(res, 200, "Day board", {
    date,
    today,
    timezone,
    clinic: { closed, closureReason: closed ? (clinic.closureNotes?.[date] ?? null) : null, hours: hours && !hours.isClosed ? { open: hours.open, close: hours.close } : null },
    counts: {
      booked: appointments.filter((a) => !["cancelled", "no_show"].includes(a.status)).length,
      waiting: count(["pending", "confirmed"]),
      arrived: count(["arrived"]),
      withDoctor: count(["in_progress"]),
      completed: count(["completed"]),
      noShow: count(["no_show"]),
      cancelled: count(["cancelled"]),
    },
    unpaid,
    doctors: columns,
    // Bookings whose doctor is no longer active stay visible.
    unassigned: presented.filter((a) => !ids.some((id) => String(id) === String(a.doctorId))).sort(receptionOrder),
  });
});

// ---------------------------------------------------------------------------------------------
// RC-4 What can be booked, and the next free times
// ---------------------------------------------------------------------------------------------

exports.bookingOptions = asyncHandler(async (req, res) => {
  const { timezone } = await clinicOf(req);
  const [doctors, services] = await Promise.all([
    Doctor.find({ clinicId: req.clinicId, isActive: true }).populate("userId", "name").populate("specializations", "name").lean(),
    Service.find({ clinicId: req.clinicId, isActive: true }).sort({ name: 1 }).lean(),
  ]);
  return response(res, 200, "Booking options", {
    timezone,
    today: dayKey(clinicToday(timezone)),
    services: services.map((s) => ({ id: s._id, name: s.name, durationMinutes: s.durationMinutes, price: s.price ?? 0, consultationTypes: typesOf(s) })),
    doctors: doctors
      .filter((d) => d.userId)
      .map((d) => ({
        id: d._id,
        name: d.userId.name,
        specializations: (d.specializations || []).map((s) => s.name),
        consultationTypes: d.consultationTypes?.length ? d.consultationTypes : ["in_person"],
        serviceIds: services.filter((s) => offers(d, s._id)).map((s) => s._id),
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    currency: "LKR",
  });
});

/** The earliest open times (next 14 days) with any doctor who offers the service and visit type. */
exports.nextSlots = asyncHandler(async (req, res) => {
  const type = req.query.type === "online" ? "online" : "in_person";
  const service = req.query.serviceId ? await Service.findOne({ _id: req.query.serviceId, clinicId: req.clinicId, isActive: true }).lean() : null;
  if (req.query.serviceId && !service) throw new AppError("Active service not found at this clinic", 404);
  if (service && !typesOf(service).includes(type)) return response(res, 200, "Next free times", { slots: [] });
  const doctors = (await Doctor.find({ clinicId: req.clinicId, isActive: true }).populate("userId", "name").lean())
    .filter((d) => (d.consultationTypes?.length ? d.consultationTypes : ["in_person"]).includes(type) && (!service || offers(d, service._id)))
    .filter((d) => !req.query.doctorId || String(d._id) === String(req.query.doctorId));
  const byId = new Map(doctors.map((d) => [String(d._id), d]));
  const now = new Date();
  const slots = await TimeSlot.find({
    doctorId: { $in: doctors.map((d) => d._id) },
    status: "available",
    startsAt: { $gt: now, $lt: new Date(now.getTime() + 14 * 86_400_000) },
  }).sort({ startsAt: 1 }).limit(Number(req.query.limit) || 8).lean();
  return response(res, 200, "Next free times", {
    slots: slots.map((s) => ({ id: s._id, startsAt: s.startsAt, endsAt: s.endsAt, doctor: { id: s.doctorId, name: byId.get(String(s.doctorId))?.userId?.name ?? "Doctor" } })),
  });
});

/** Active colleagues at this clinic (names and roles only), to start a staff chat. */
exports.colleagues = asyncHandler(async (req, res) => {
  const rows = await ClinicStaff.find({ clinicId: req.clinicId, isActive: true, userId: { $ne: req.user._id } }).populate("userId", "name role isActive").lean();
  const items = rows
    .filter((m) => m.userId && m.userId.isActive !== false && m.userId.role === m.role)
    .map((m) => ({ id: m.userId._id, name: m.userId.name, role: m.role }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return response(res, 200, "Colleagues", { items });
});

// ---------------------------------------------------------------------------------------------
// RC-3 Patient ID recovery at the desk
// ---------------------------------------------------------------------------------------------

const sameDay = (a, b) => a && b && dayKey(a) === dayKey(b);

/** The patient, after checking the NIC and date of birth they gave at the desk (audited either way). */
const verifiedPatient = async (req, select = "") => {
  const found = User.findOne({ _id: req.params.id, role: "patient" });
  const patient = await (select ? found.select(select) : found);
  if (!patient) throw new AppError("Patient not found", 404);
  const nicMatches = patient.nic && String(req.body.nic || "").trim().toUpperCase() === patient.nic.toUpperCase();
  const dobMatches = sameDay(patient.dateOfBirth, req.body.dateOfBirth);
  if (!nicMatches || !dobMatches) {
    await writeAudit(req, { action: "patient.identity.mismatch", entity: "User", entityId: patient._id, clinicId: req.clinicId, flagged: true });
    throw new AppError("The NIC or date of birth doesn't match our record. Check the patient's NIC card and try again.", 422, "IDENTITY_MISMATCH");
  }
  // Proven in person: link them to this clinic so reception can find them again.
  if (!patient.clinicIds?.some((id) => String(id) === String(req.clinicId))) {
    await User.updateOne({ _id: patient._id }, { $addToSet: { clinicIds: req.clinicId } });
  }
  return patient;
};

const mask = { email: (v) => (v ? `${v.slice(0, 1)}•••@${v.split("@")[1]}` : null), mobile: (v) => (v ? `•••• ${v.slice(-4)}` : null) };

exports.verifyIdentity = asyncHandler(async (req, res) => {
  const patient = await verifiedPatient(req);
  await writeAudit(req, { action: "patient.identity.verified", entity: "User", entityId: patient._id, clinicId: req.clinicId });
  return response(res, 200, "Identity confirmed", {
    id: patient._id,
    name: patient.name,
    patientId: patient.patientId,
    email: mask.email(patient.email),
    mobile: mask.mobile(patient.mobile),
    isActive: patient.isActive,
  });
});

exports.sendContactCode = asyncHandler(async (req, res) => {
  const patient = await verifiedPatient(req, "+otpHash");
  const field = req.body.field;
  const value = field === "email" ? req.body.value.trim().toLowerCase() : req.body.value.replace(/[\s()-]/g, "");
  if (value === patient[field]) throw new AppError("That's already their contact. Enter the new one.", 422, "SAME_CONTACT");
  if (await User.exists({ [field]: value, _id: { $ne: patient._id } })) {
    throw new AppError(field === "email" ? "Another account already uses that email" : "Another account already uses that number", 409, "CONTACT_IN_USE");
  }
  patient.pendingContact = value;
  patient.pendingContactField = field;
  await patient.save();
  await sendOtp(patient, `contact_${field}`, field === "email" ? "email" : "sms", value);
  await writeAudit(req, { action: "patient.contact.code_sent", entity: "User", entityId: patient._id, clinicId: req.clinicId, after: { field, to: field === "email" ? mask.email(value) : mask.mobile(value) } });
  return response(res, 200, field === "email" ? "Code sent to the new email" : "Code sent to the new number", { field });
});

exports.verifyContactCode = asyncHandler(async (req, res) => {
  // All fields plus the code hash: checkOtp needs the code's purpose, expiry and attempt count.
  const patient = await User.findOne({ _id: req.params.id, role: "patient" }).select("+otpHash");
  if (!patient) throw new AppError("Patient not found", 404);
  const field = req.body.field;
  await checkOtp(patient, req.body.code, `contact_${field}`, req);
  if (patient.pendingContactField !== field || !patient.pendingContact) throw new AppError("Send a new code and try again", 400, "NO_PENDING_CONTACT");
  const before = { email: patient.email, mobile: patient.mobile };
  patient[field] = patient.pendingContact;
  patient.pendingContact = undefined;
  patient.pendingContactField = undefined;
  await patient.save();
  await writeAudit(req, { action: "patient.contact.updated", entity: "User", entityId: patient._id, clinicId: req.clinicId, before, after: { email: patient.email, mobile: patient.mobile }, flagged: true });
  return response(res, 200, field === "email" ? "Email updated" : "Mobile number updated", { email: patient.email, mobile: patient.mobile });
});

exports.resendPatientId = asyncHandler(async (req, res) => {
  const patient = await verifiedPatient(req);
  const text = `Your MediLink Patient ID is ${patient.patientId}`;
  const sent = [];
  if (req.body.channel !== "sms" && patient.email) {
    runInBackground("desk-patient-id-email", () => sendEmail(patient.email, "Your MediLink Patient ID", text));
    sent.push("email");
  }
  if (req.body.channel !== "email" && patient.mobile && smsEnabled()) {
    runInBackground("desk-patient-id-sms", () => sendSms(patient.mobile, text));
    sent.push("sms");
  }
  if (!sent.length) throw new AppError("They have no contact for that. Add a mobile number or email first.", 422, "NO_CONTACT");
  await User.updateOne({ _id: patient._id }, { $set: { patientIdLastSentAt: new Date() } });
  await writeAudit(req, { action: "patient.patient_id.resent_at_desk", entity: "User", entityId: patient._id, clinicId: req.clinicId, after: { sent } });
  return response(res, 200, "Patient ID sent", { sent, patientId: patient.patientId });
});

const identity = [
  param("id").isMongoId(),
  body("nic").isString().trim().isLength({ min: 5, max: 32 }).withMessage("Enter their NIC number"),
  body("dateOfBirth").isISO8601().withMessage("Enter their date of birth"),
];

exports.validators = {
  board: [query("date").optional().matches(DAY)],
  next: [query("serviceId").optional().isMongoId(), query("doctorId").optional().isMongoId(), query("type").optional().isIn(["in_person", "online"]), query("limit").optional().isInt({ min: 1, max: 20 })],
  identity,
  sendCode: [
    ...identity,
    body("field").isIn(["email", "mobile"]),
    body("value").if(body("field").equals("email")).isEmail().withMessage("Enter an email address like name@example.com"),
    body("value").if(body("field").equals("mobile")).matches(/^\+?[0-9\s()-]{7,20}$/).withMessage("Enter a mobile number like 077 123 4567"),
  ],
  verifyCode: [param("id").isMongoId(), body("field").isIn(["email", "mobile"]), body("code").matches(/^\d{6}$/).withMessage("Enter the 6-digit code")],
  resend: [...identity, body("channel").optional().isIn(["email", "sms", "both"])],
};
