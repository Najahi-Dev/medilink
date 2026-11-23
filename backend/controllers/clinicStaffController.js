// CA-3 Doctors (C4) and CA-4 Reception staff & clinic users (C5, C14 users), for the clinic admin's
// own clinic only (clinicScope sets req.clinicId). Creating accounts reuses createStaffAccount
// (temporary password by email, also returned outside production). Deactivating and reactivating
// a doctor keep using DELETE /doctors/:id (cancels upcoming bookings) and PATCH /doctors/:id/active.
const bcrypt = require("bcryptjs");
const { body, param, query } = require("express-validator");
const { Appointment, ClinicStaff, Doctor, DoctorAvailability, LoginSession, Service, Specialization, User } = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const { writeAudit } = require("../services/auditService");
const { sendTemplate } = require("../services/emailService");
const { temporaryPasswordEmail } = require("../services/emailTemplates");
const { createStaffAccount, devOnly, publicUser, randomPassword } = require("./masterController");

const ACTIVE_BOOKING = ["pending", "confirmed", "arrived", "in_progress"];
const ROLES = ["clinic_admin", "doctor", "receptionist"];
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const MOBILE = /^\+?[0-9\s()-]{7,20}$/;

/** "Invited" until the person signs in for the first time and sets their own password. */
const accountState = (user, membershipActive) => {
  if (!user.isActive || membershipActive === false) return "inactive";
  if (user.mustChangePassword && !user.lastLoginAt) return "invited";
  return "active";
};

const userFields = "name email mobile isActive mustChangePassword lastLoginAt createdAt";

// ---------------------------------------------------------------------------------------------
// Doctors (CA-3)
// ---------------------------------------------------------------------------------------------

const presentDoctor = (doctor, extra = {}) => {
  const user = doctor.userId || {};
  return {
    id: doctor._id,
    userId: user._id,
    name: user.name ?? "Doctor",
    email: user.email ?? null,
    mobile: user.mobile ?? null,
    state: accountState(user, doctor.isActive),
    isActive: Boolean(doctor.isActive && user.isActive),
    lastLoginAt: user.lastLoginAt ?? null,
    specializations: (doctor.specializations || []).map((s) => ({ id: s._id, name: s.name })),
    consultationTypes: doctor.consultationTypes?.length ? doctor.consultationTypes : ["in_person"],
    offersAllServices: !doctor.serviceIds?.length,
    services: (doctor.serviceIds || []).map((s) => ({ id: s._id, name: s.name, isActive: s.isActive })),
    consultationDurationMinutes: doctor.consultationDurationMinutes,
    qualifications: doctor.qualifications ?? null,
    registrationNumber: doctor.registrationNumber ?? null,
    experienceYears: doctor.experienceYears ?? null,
    languages: doctor.languages ?? [],
    biography: doctor.biography ?? null,
    createdAt: doctor.createdAt,
    ...extra,
  };
};

const formOptions = async (clinicId) => {
  const [specializations, services] = await Promise.all([
    Specialization.find({ isActive: { $ne: false } }).sort({ name: 1 }).select("name").lean(),
    Service.find({ clinicId, isActive: true }).sort({ name: 1 }).select("name").lean(),
  ]);
  return {
    specializations: specializations.map((s) => ({ id: s._id, name: s.name })),
    services: services.map((s) => ({ id: s._id, name: s.name })),
  };
};

exports.listDoctors = asyncHandler(async (req, res) => {
  const doctors = await Doctor.find({ clinicId: req.clinicId })
    .populate("userId", userFields)
    .populate("specializations", "name")
    .populate("serviceIds", "name isActive")
    .lean();
  const upcoming = await Appointment.aggregate([
    { $match: { clinicId: req.clinicId, startsAt: { $gt: new Date() }, status: { $in: ACTIVE_BOOKING } } },
    { $group: { _id: "$doctorId", count: { $sum: 1 } } },
  ]);
  const upcomingBy = new Map(upcoming.map((u) => [String(u._id), u.count]));

  let items = doctors.filter((d) => d.userId).map((d) => presentDoctor(d, { upcomingAppointments: upcomingBy.get(String(d._id)) || 0 }));
  const counts = { active: items.filter((d) => d.state !== "inactive").length, inactive: items.filter((d) => d.state === "inactive").length };
  if (req.query.status === "active") items = items.filter((d) => d.state !== "inactive");
  if (req.query.status === "inactive") items = items.filter((d) => d.state === "inactive");
  if (req.query.search) {
    const term = new RegExp(escapeRegex(req.query.search.trim()), "i");
    items = items.filter((d) => term.test(d.name) || term.test(d.email || "") || d.specializations.some((s) => term.test(s.name)));
  }
  items.sort((a, b) => Number(b.state !== "inactive") - Number(a.state !== "inactive") || a.name.localeCompare(b.name));
  return response(res, 200, "Doctors", { items, counts, ...(await formOptions(req.clinicId)) });
});

exports.doctorDetail = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findOne({ _id: req.params.id, clinicId: req.clinicId })
    .populate("userId", userFields)
    .populate("specializations", "name")
    .populate("serviceIds", "name isActive")
    .lean();
  if (!doctor || !doctor.userId) throw new AppError("Doctor not found", 404);
  const now = new Date();
  const [weekly, timeOff, upcoming, upcomingCount, completed30d, sessions] = await Promise.all([
    DoctorAvailability.find({ doctorId: doctor._id, type: "weekly", isActive: true }).sort({ dayOfWeek: 1, startTime: 1 }).select("dayOfWeek startTime endTime").lean(),
    DoctorAvailability.find({ doctorId: doctor._id, type: { $in: ["leave", "block"] }, isActive: true, endAt: { $gt: now } }).sort({ startAt: 1 }).limit(10).select("type startAt endAt reason").lean(),
    Appointment.find({ doctorId: doctor._id, startsAt: { $gt: now }, status: { $in: ACTIVE_BOOKING } })
      .sort({ startsAt: 1 })
      .limit(10)
      .select("startsAt status consultationType patientId serviceId")
      .populate("patientId", "name patientId")
      .populate("serviceId", "name")
      .lean(),
    Appointment.countDocuments({ doctorId: doctor._id, startsAt: { $gt: now }, status: { $in: ACTIVE_BOOKING } }),
    Appointment.countDocuments({ doctorId: doctor._id, status: "completed", startsAt: { $gte: new Date(now.getTime() - 30 * 86_400_000) } }),
    LoginSession.countDocuments({ userId: doctor.userId._id, revokedAt: null, expiresAt: { $gt: now } }),
  ]);
  return response(res, 200, "Doctor", {
    doctor: presentDoctor(doctor, { upcomingAppointments: upcomingCount, completed30d, activeSessions: sessions }),
    schedule: {
      weekly: weekly.map((w) => ({ dayOfWeek: w.dayOfWeek, startTime: w.startTime, endTime: w.endTime })),
      timeOff: timeOff.map((t) => ({ type: t.type, startAt: t.startAt, endAt: t.endAt, reason: t.reason ?? null })),
    },
    upcoming: upcoming.map((a) => ({
      id: a._id,
      startsAt: a.startsAt,
      status: a.status,
      consultationType: a.consultationType,
      patient: a.patientId ? { name: a.patientId.name, patientId: a.patientId.patientId ?? null } : null,
      service: a.serviceId ? { name: a.serviceId.name } : null,
    })),
    ...(await formOptions(req.clinicId)),
  });
});

/** Check specialisations exist and services belong to this clinic and are active. */
const checkLinks = async (clinicId, b) => {
  if (b.specializations?.length) {
    const found = await Specialization.countDocuments({ _id: { $in: b.specializations } });
    if (found !== new Set(b.specializations.map(String)).size) throw new AppError("Choose specialties from the list", 422, "UNKNOWN_SPECIALIZATION");
  }
  if (b.serviceIds?.length) {
    const found = await Service.countDocuments({ _id: { $in: b.serviceIds }, clinicId, isActive: true });
    if (found !== new Set(b.serviceIds.map(String)).size) throw new AppError("Choose active services from this clinic", 422, "UNKNOWN_SERVICE");
  }
};

const DOCTOR_FIELDS = ["specializations", "biography", "consultationTypes", "serviceIds", "consultationDurationMinutes", "qualifications", "registrationNumber", "experienceYears", "languages"];
const doctorFieldsFrom = (b) => {
  const out = {};
  for (const key of DOCTOR_FIELDS) if (b[key] !== undefined) out[key] = b[key] === "" ? undefined : b[key];
  if (out.languages) out.languages = [...new Set(out.languages.map((l) => l.trim()).filter(Boolean))];
  return out;
};

exports.createDoctor = asyncHandler(async (req, res) => {
  await checkLinks(req.clinicId, req.body);
  const created = await createStaffAccount(req, { role: "doctor", clinicId: req.clinicId, doctorDetails: doctorFieldsFrom(req.body) });
  return response(res, 201, "Doctor added. Their temporary password was sent by email.", {
    id: created.doctor._id,
    email: created.user.email,
    ...devOnly(created.temporaryPassword),
  });
});

exports.updateDoctor = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findOne({ _id: req.params.id, clinicId: req.clinicId });
  if (!doctor) throw new AppError("Doctor not found", 404);
  const user = await User.findById(doctor.userId);
  if (!user) throw new AppError("Doctor not found", 404);
  await checkLinks(req.clinicId, req.body);
  if (req.body.mobile && req.body.mobile !== user.mobile && (await User.exists({ mobile: req.body.mobile, _id: { $ne: user._id } }))) {
    throw new AppError("That phone number is already used by another account", 409, "MOBILE_IN_USE");
  }
  const before = { doctor: doctor.toObject(), user: publicUser(user) };
  Object.assign(doctor, doctorFieldsFrom(req.body));
  if (req.body.name !== undefined) user.name = req.body.name.trim();
  if (req.body.mobile !== undefined) user.mobile = req.body.mobile || undefined;
  await Promise.all([doctor.save(), user.save()]);
  await writeAudit(req, { action: "doctor.updated", entity: "Doctor", entityId: doctor._id, clinicId: req.clinicId, before, after: { doctor, user: publicUser(user) } });
  return response(res, 200, "Doctor saved", { id: doctor._id });
});

// ---------------------------------------------------------------------------------------------
// Reception staff and everyone at the clinic (CA-4)
// ---------------------------------------------------------------------------------------------

exports.listStaff = asyncHandler(async (req, res) => {
  const memberships = await ClinicStaff.find({ clinicId: req.clinicId }).populate("userId", `${userFields} role`).lean();
  const doctors = await Doctor.find({ clinicId: req.clinicId }).select("userId").lean();
  const doctorIdByUser = new Map(doctors.map((d) => [String(d.userId), d._id]));
  // People who now work at another clinic (moved by a super admin) are history here.
  const inactiveUserIds = memberships.filter((m) => !m.isActive && m.userId).map((m) => m.userId._id);
  const movedAway = new Set(
    (await ClinicStaff.find({ userId: { $in: inactiveUserIds }, clinicId: { $ne: req.clinicId }, isActive: true }).select("userId").lean()).map((m) => String(m.userId)),
  );
  // A membership whose role no longer matches the account (role changed by a super admin) is history too.
  let items = memberships
    .filter((m) => m.userId && m.userId.role === m.role && !movedAway.has(String(m.userId._id)))
    .map((m) => ({
      id: m.userId._id,
      membershipId: m._id,
      role: m.role,
      name: m.userId.name,
      email: m.userId.email ?? null,
      mobile: m.userId.mobile ?? null,
      state: accountState(m.userId, m.isActive),
      lastLoginAt: m.userId.lastLoginAt ?? null,
      createdAt: m.userId.createdAt,
      doctorId: doctorIdByUser.get(String(m.userId._id)) ?? null,
      isSelf: String(m.userId._id) === String(req.user._id),
    }));
  const counts = Object.fromEntries(ROLES.map((role) => [role, items.filter((i) => i.role === role && i.state !== "inactive").length]));
  if (req.query.role && req.query.role !== "all") items = items.filter((i) => i.role === req.query.role);
  if (req.query.status === "active") items = items.filter((i) => i.state !== "inactive");
  if (req.query.status === "inactive") items = items.filter((i) => i.state === "inactive");
  if (req.query.search) {
    const term = new RegExp(escapeRegex(req.query.search.trim()), "i");
    items = items.filter((i) => term.test(i.name) || term.test(i.email || "") || term.test(i.mobile || ""));
  }
  const order = { clinic_admin: 0, doctor: 1, receptionist: 2 };
  items.sort((a, b) => Number(b.state !== "inactive") - Number(a.state !== "inactive") || order[a.role] - order[b.role] || a.name.localeCompare(b.name));
  return response(res, 200, "Clinic staff", { items, counts });
});

exports.createReceptionist = asyncHandler(async (req, res) => {
  const created = await createStaffAccount(req, { role: "receptionist", clinicId: req.clinicId });
  return response(res, 201, "Reception account added. Their temporary password was sent by email.", {
    id: created.user._id,
    email: created.user.email,
    ...devOnly(created.temporaryPassword),
  });
});

/** The staff member (doctor or reception) at this clinic, or 404. Clinic admins are managed by super admins. */
const loadStaff = async (req, roles = ["doctor", "receptionist"]) => {
  const user = await User.findById(req.params.userId);
  if (!user || !roles.includes(user.role)) throw new AppError("Staff member not found", 404);
  const membership = await ClinicStaff.findOne({ userId: user._id, clinicId: req.clinicId, role: user.role });
  if (!membership) throw new AppError("Staff member not found", 404);
  return { user, membership };
};

exports.updateReceptionist = asyncHandler(async (req, res) => {
  const { user } = await loadStaff(req, ["receptionist"]);
  if (req.body.mobile && req.body.mobile !== user.mobile && (await User.exists({ mobile: req.body.mobile, _id: { $ne: user._id } }))) {
    throw new AppError("That phone number is already used by another account", 409, "MOBILE_IN_USE");
  }
  const before = publicUser(user);
  if (req.body.name !== undefined) user.name = req.body.name.trim();
  if (req.body.mobile !== undefined) user.mobile = req.body.mobile || undefined;
  await user.save();
  await writeAudit(req, { action: "receptionist.updated", entity: "User", entityId: user._id, clinicId: req.clinicId, before, after: publicUser(user) });
  return response(res, 200, "Saved", { id: user._id });
});

exports.setReceptionistActive = asyncHandler(async (req, res) => {
  const { user, membership } = await loadStaff(req, ["receptionist"]);
  const before = { isActive: user.isActive, membershipActive: membership.isActive };
  membership.isActive = req.body.isActive;
  user.isActive = req.body.isActive;
  if (!req.body.isActive) user.sessionVersion += 1;
  await Promise.all([membership.save(), user.save()]);
  if (!req.body.isActive) await LoginSession.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  await writeAudit(req, {
    action: req.body.isActive ? "receptionist.reactivated" : "receptionist.deactivated",
    entity: "User",
    entityId: user._id,
    clinicId: req.clinicId,
    before,
    after: { isActive: req.body.isActive },
    flagged: !req.body.isActive,
  });
  return response(res, 200, req.body.isActive ? "Reactivated. They can sign in again." : "Deactivated and signed out everywhere.", { id: user._id });
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const { user } = await loadStaff(req);
  if (!user.isActive) throw new AppError("Reactivate this account before resetting its password", 422, "ACCOUNT_INACTIVE");
  const temporaryPassword = randomPassword();
  user.passwordHash = await bcrypt.hash(temporaryPassword, 12);
  user.mustChangePassword = true;
  user.failedLoginAttempts = 0;
  user.lockUntil = undefined;
  user.sessionVersion += 1;
  await user.save();
  await LoginSession.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  if (user.email) await sendTemplate(user.email, temporaryPasswordEmail({ kind: "reset", name: user.name, email: user.email, role: user.role, password: temporaryPassword }));
  await writeAudit(req, { action: "user.password.reset", entity: "User", entityId: user._id, clinicId: req.clinicId, after: { mustChangePassword: true }, flagged: true });
  return response(res, 200, "Temporary password sent by email", { email: user.email, ...devOnly(temporaryPassword) });
});

exports.signOutEverywhere = asyncHandler(async (req, res) => {
  const { user } = await loadStaff(req);
  user.sessionVersion += 1;
  await user.save();
  const result = await LoginSession.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  await writeAudit(req, { action: "user.sessions.revoked", entity: "User", entityId: user._id, clinicId: req.clinicId, flagged: true });
  return response(res, 200, "Signed out everywhere", { sessions: result.modifiedCount });
});

// ---------------------------------------------------------------------------------------------

const person = (optional) => {
  const o = (chain) => (optional ? chain.optional() : chain);
  return [
    o(body("name")).isString().trim().isLength({ min: 2, max: 120 }).withMessage("Enter their full name"),
    body("mobile").optional({ values: "falsy" }).trim().matches(MOBILE).withMessage("Enter a phone number like 077 123 4567"),
  ];
};
const account = [
  ...person(false),
  body("email").isEmail().withMessage("Enter an email address like name@example.com").normalizeEmail(),
  body("nic").optional({ values: "falsy" }).trim().matches(/^\d{9}[VvXx]$|^\d{12}$/).withMessage("Enter an NIC like 851234567V or 198512345678").toUpperCase(),
];
const doctorProfile = [
  body("specializations").optional().isArray({ max: 10 }),
  body("specializations.*").isMongoId(),
  body("serviceIds").optional().isArray({ max: 100 }),
  body("serviceIds.*").isMongoId(),
  body("consultationTypes").optional().isArray({ min: 1, max: 2 }).withMessage("Choose at least one visit type"),
  body("consultationTypes.*").isIn(["in_person", "online"]),
  body("consultationDurationMinutes").optional().isInt({ min: 5, max: 240 }).withMessage("Choose a visit length from 5 to 240 minutes").toInt(),
  body("qualifications").optional({ values: "null" }).isString().trim().isLength({ max: 200 }),
  body("registrationNumber").optional({ values: "null" }).isString().trim().isLength({ max: 40 }),
  body("experienceYears").optional({ values: "null" }).isInt({ min: 0, max: 70 }).withMessage("Enter years from 0 to 70").toInt(),
  body("languages").optional().isArray({ max: 10 }),
  body("languages.*").isString().trim().isLength({ min: 1, max: 40 }),
  body("biography").optional({ values: "null" }).isString().isLength({ max: 2000 }),
  body(["role", "clinicId", "isActive", "email"]).if((value, { req }) => req.method === "PATCH").not().exists().withMessage("Not allowed here"),
];

exports.validators = {
  list: [query("search").optional().isString().isLength({ max: 100 }), query("status").optional().isIn(["all", "active", "inactive"]), query("role").optional().isIn(["all", ...ROLES])],
  doctorId: [param("id").isMongoId()],
  createDoctor: [...account, ...doctorProfile],
  updateDoctor: [param("id").isMongoId(), ...person(true), ...doctorProfile],
  createReceptionist: account,
  updateReceptionist: [param("userId").isMongoId(), ...person(true), body(["email", "role", "clinicId"]).not().exists().withMessage("Not allowed here")],
  userId: [param("userId").isMongoId()],
  active: [param("userId").isMongoId(), body("isActive").isBoolean().toBoolean()],
};
