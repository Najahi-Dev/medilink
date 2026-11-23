const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const { body } = require("express-validator");
const {
  User,
  Clinic,
  ClinicStaff,
  Specialization,
  Doctor,
  Service,
  Appointment,
  TimeSlot,
  LoginSession,
} = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const pagination = require("../utils/pagination");
const { writeAudit, snapshot } = require("../services/auditService");
const { sendTemplate } = require("../services/emailService");
const { temporaryPasswordEmail } = require("../services/emailTemplates");
const { cancelAppointment, rescheduleAppointment } = require("../services/bookingService");

const publicUser = (user) => {
  const result = snapshot(user) || {};
  for (const key of [
    "passwordHash", "otpHash", "otpExpiresAt", "otpAttempts", "otpLastSentAt", "otpPurpose",
    "pendingContact", "pendingContactField", "mfaSecret", "mfaPendingSecret", "backupCodeHashes",
    "failedLoginAttempts", "lockUntil", "sessionVersion", "disabledByClinic",
  ]) delete result[key];
  return result;
};
const randomPassword = () => `${crypto.randomBytes(10).toString("base64url")}A1!`;
const ensureClinic = (req) => {
  if (!req.clinicId && req.user.role !== "super_admin") throw new AppError("Clinic scope required", 403);
  return req.clinicId;
};
const list = (Model, options = {}) => asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = pagination(req.query);
  const filter = {};
  if (options.clinicField) {
    if (req.user?.role !== "super_admin" && req.clinicId) filter[options.clinicField] = ensureClinic(req);
    else if (req.query.clinicId) filter[options.clinicField] = req.query.clinicId;
  }
  if (options.active !== false && Model.schema.path("isActive")) {
    if (req.query.isActive === "true") filter.isActive = true;
    else if (req.query.isActive === "false") filter.isActive = false;
  }
  if (options.activeClinic) {
    const activeClinicIds = await Clinic.distinct("_id", { isActive: true });
    filter.clinicId = filter.clinicId
      ? { $eq: filter.clinicId, $in: activeClinicIds }
      : { $in: activeClinicIds };
  }
  if (req.query.search && options.searchFields?.length) {
    const escaped = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = options.searchFields.map((field) => ({ [field]: { $regex: escaped, $options: "i" } }));
  }
  if (options.extraFilter) Object.assign(filter, options.extraFilter(req));
  const [items, total] = await Promise.all([
    Model.find(filter).sort(sort).skip(skip).limit(limit).select(options.select || undefined).lean(),
    Model.countDocuments(filter),
  ]);
  return response(res, 200, "Records retrieved", { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});
const findPatientIdsForClinic = async (clinicId) =>
  [...new Set([
    ...(await Appointment.distinct("patientId", { clinicId })).map(String),
    ...(await User.distinct("_id", { role: "patient", clinicIds: clinicId })).map(String),
  ])];

exports.listClinics = list(Clinic, { searchFields: ["name", "code", "address"] });
exports.listSpecializations = list(Specialization, { searchFields: ["name", "description"] });
exports.listServices = list(Service, { clinicField: "clinicId", activeClinic: true, searchFields: ["name", "description"] });
exports.listDoctors = list(Doctor, { clinicField: "clinicId", activeClinic: true, searchFields: ["biography"] });
exports.listStaff = list(ClinicStaff, { clinicField: "clinicId", extraFilter: (req) => req.query.role ? { role: req.query.role } : {} });

exports.listPatients = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = pagination(req.query);
  const filter = { role: "patient", deletedAt: null };
  if (req.user.role !== "super_admin") filter._id = { $in: await findPatientIdsForClinic(ensureClinic(req)) };
  if (req.query.isActive === "true") filter.isActive = true;
  if (req.query.isActive === "false") filter.isActive = false;
  if (req.query.search) {
    const escaped = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = ["name", "email", "mobile", "nic", "patientId"].map((field) => ({ [field]: { $regex: escaped, $options: "i" } }));
  }
  const [items, total] = await Promise.all([
    User.find(filter).sort(sort).skip(skip).limit(limit)
      .select("name email mobile nic dateOfBirth patientId role isActive isProfileComplete notificationPreferences createdAt updatedAt").lean(),
    User.countDocuments(filter),
  ]);
  return response(res, 200, "Patients retrieved", { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

const maskEmail = (email) => {
  if (!email) return null;
  const [name, domain] = email.split("@");
  return `${name.slice(0, 1)}${"*".repeat(Math.max(1, name.length - 1))}@${domain}`;
};
const maskTail = (value) => (value ? `${"*".repeat(Math.max(0, value.length - 4))}${value.slice(-4)}` : null);
const normaliseMobile = (value) => value.replace(/[\s()-]/g, "");

/**
 * Reception patient search (screen R4: "search first so no duplicate account is created").
 *
 * • Partial text (name, part of a number) searches this clinic's own patients, as before.
 * • An exact identifier — 8-digit Patient ID, NIC, mobile or email — also searches every clinic,
 *   so a patient who registered online (or at another branch) is found instead of re-registered.
 *   Those matches return masked contact details and `linkedToClinic: false`; booking them links
 *   the patient to this clinic, after which the full record is visible here.
 */
exports.searchPatients = asyncHandler(async (req, res) => {
  const clinicId = ensureClinic(req);
  const term = String(req.query.search || "").trim();
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const fields = "name email mobile nic dateOfBirth patientId isActive createdAt";

  const ownIds = req.user.role === "super_admin" ? null : await findPatientIdsForClinic(clinicId);
  const ownFilter = {
    role: "patient",
    deletedAt: null,
    ...(ownIds ? { _id: { $in: ownIds } } : {}),
    $or: ["name", "email", "mobile", "nic", "patientId"].map((field) => ({ [field]: { $regex: escaped, $options: "i" } })),
  };

  const exact = [];
  if (/^\d{8}$/.test(term)) exact.push({ patientId: term });
  if (/^[0-9]{9}[VvXx]$|^[0-9]{12}$/.test(term)) exact.push({ nic: term.toUpperCase() });
  if (/^\+?[0-9\s()-]{7,20}$/.test(term)) exact.push({ mobile: term }, { mobile: normaliseMobile(term) });
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(term)) exact.push({ email: term.toLowerCase() });

  const [own, global] = await Promise.all([
    User.find(ownFilter).select(fields).sort({ name: 1 }).limit(50).lean(),
    // Elsewhere in MediLink (e.g. registered online, never visited here): exact contact matches,
    // plus name matches from 3 letters. Returned masked; the desk confirms identity before booking.
    exact.length || term.length >= 3
      ? User.find({ role: "patient", deletedAt: null, $or: [...exact, ...(term.length >= 3 ? [{ name: { $regex: escaped, $options: "i" } }] : [])] }).select(fields).sort({ name: 1 }).limit(10).lean()
      : [],
  ]);

  const ownSet = new Set((ownIds || own.map((p) => p._id)).map(String));
  const seen = new Set();
  const items = [];
  for (const patient of own) {
    seen.add(String(patient._id));
    items.push({ ...patient, linkedToClinic: true });
  }
  for (const patient of global) {
    if (seen.has(String(patient._id))) continue;
    const linked = req.user.role === "super_admin" || ownSet.has(String(patient._id));
    items.push(linked ? { ...patient, linkedToClinic: true } : {
      _id: patient._id,
      name: patient.name,
      patientId: patient.patientId,
      dateOfBirth: patient.dateOfBirth,
      email: maskEmail(patient.email),
      mobile: maskTail(patient.mobile),
      nic: maskTail(patient.nic),
      isActive: patient.isActive,
      linkedToClinic: false,
    });
  }
  return response(res, 200, "Patients retrieved", { items, pagination: { page: 1, limit: items.length, total: items.length, pages: 1 } });
});

exports.getPatient = asyncHandler(async (req, res) => {
  const patient = await User.findOne({ _id: req.params.id, role: "patient" })
    .select("name email mobile nic dateOfBirth patientId role isActive isProfileComplete notificationPreferences clinicIds createdAt updatedAt");
  if (!patient) throw new AppError("Patient not found", 404);
  if (req.user.role !== "super_admin") {
    const clinicId = ensureClinic(req);
    const linked = patient.clinicIds?.some((id) => String(id) === String(clinicId))
      || await Appointment.exists({ patientId: patient._id, clinicId });
    if (!linked) throw new AppError("Patient not found in this clinic", 404);
  }
  return response(res, 200, "Patient retrieved", patient);
});

const CLINIC_FIELDS = ["name", "code", "address", "city", "phone", "email", "timezone", "location", "openingHours", "holidays"];
const codeInUse = (error) => error?.code === 11000 && Object.keys(error.keyPattern || {}).includes("code");

exports.createClinic = asyncHandler(async (req, res) => {
  const fields = Object.fromEntries(CLINIC_FIELDS.filter((key) => req.body[key] !== undefined).map((key) => [key, req.body[key]]));
  let clinic;
  try {
    clinic = await Clinic.create(fields);
  } catch (error) {
    if (codeInUse(error)) throw new AppError("That branch code is already used by another clinic", 409, "CLINIC_CODE_IN_USE");
    throw error;
  }
  await writeAudit(req, { action: "clinic.created", entity: "Clinic", entityId: clinic._id, after: clinic });
  return response(res, 201, "Clinic created", clinic);
});

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Super-admin clinic list (screen S3): filters, sorting and paging, plus each clinic's admins,
 * active doctors and upcoming appointments, and the list of cities for the filter.
 */
exports.clinicSummary = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const filter = {};
  if (req.query.status === "active") filter.isActive = true;
  if (req.query.status === "inactive") filter.isActive = false;
  if (req.query.city) filter.city = req.query.city;
  if (req.query.search) {
    const pattern = { $regex: escapeRegex(req.query.search), $options: "i" };
    filter.$or = [{ name: pattern }, { code: pattern }, { city: pattern }, { address: pattern }];
  }
  const sortField = ["name", "code", "city", "createdAt"].includes(req.query.sortBy) ? req.query.sortBy : "name";
  const sort = { [sortField]: req.query.sortOrder === "desc" ? -1 : 1, _id: 1 };

  const [clinics, total, cities] = await Promise.all([
    Clinic.find(filter).sort(sort).collation({ locale: "en", strength: 2 }).skip(skip).limit(limit).lean(),
    Clinic.countDocuments(filter),
    Clinic.distinct("city", { city: { $nin: [null, ""] } }),
  ]);
  const ids = clinics.map((clinic) => clinic._id);
  const [admins, doctors, upcoming] = await Promise.all([
    ClinicStaff.find({ clinicId: { $in: ids }, role: "clinic_admin", isActive: true }).populate("userId", "name email isActive").lean(),
    Doctor.aggregate([{ $match: { clinicId: { $in: ids }, isActive: true } }, { $group: { _id: "$clinicId", count: { $sum: 1 } } }]),
    Appointment.aggregate([
      { $match: { clinicId: { $in: ids }, startsAt: { $gt: new Date() }, status: { $in: ["pending", "confirmed"] } } },
      { $group: { _id: "$clinicId", count: { $sum: 1 } } },
    ]),
  ]);
  const countBy = (rows) => new Map(rows.map((row) => [String(row._id), row.count]));
  const doctorCount = countBy(doctors);
  const upcomingCount = countBy(upcoming);

  const items = clinics.map((clinic) => ({
    ...clinic,
    admins: admins
      .filter((membership) => String(membership.clinicId) === String(clinic._id) && membership.userId)
      .map(({ userId }) => ({ id: userId._id, name: userId.name, email: userId.email, isActive: userId.isActive })),
    doctorCount: doctorCount.get(String(clinic._id)) || 0,
    upcomingAppointments: upcomingCount.get(String(clinic._id)) || 0,
  }));
  return response(res, 200, "Clinics retrieved", {
    items,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    filters: { cities: cities.sort((a, b) => a.localeCompare(b)) },
  });
});

/** What deactivating a clinic would affect (shown before the super admin confirms). */
exports.clinicImpact = asyncHandler(async (req, res) => {
  const clinic = await Clinic.findById(req.params.id).select("name isActive").lean();
  if (!clinic) throw new AppError("Clinic not found", 404);
  const [staff, doctors, futureAppointments, patients] = await Promise.all([
    ClinicStaff.aggregate([{ $match: { clinicId: clinic._id, isActive: true } }, { $group: { _id: "$role", count: { $sum: 1 } } }]),
    Doctor.countDocuments({ clinicId: clinic._id, isActive: true }),
    Appointment.countDocuments({ clinicId: clinic._id, startsAt: { $gt: new Date() }, status: { $in: ["pending", "confirmed", "arrived", "in_progress"] } }),
    User.countDocuments({ role: "patient", clinicIds: clinic._id }),
  ]);
  const byRole = Object.fromEntries(staff.map((row) => [row._id, row.count]));
  return response(res, 200, "Clinic impact", {
    clinic,
    staff: { clinicAdmins: byRole.clinic_admin || 0, receptionists: byRole.receptionist || 0, doctors: byRole.doctor || 0 },
    activeDoctors: doctors,
    futureAppointments,
    linkedPatients: patients,
  });
});

exports.updateClinic = asyncHandler(async (req, res) => {
  const before = await Clinic.findById(req.params.id);
  if (!before) throw new AppError("Clinic not found", 404);
  const updates = {};
  for (const key of CLINIC_FIELDS) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }
  let clinic;
  try {
    clinic = await Clinic.findByIdAndUpdate(req.params.id, { $set: updates }, { returnDocument: "after", runValidators: true });
  } catch (error) {
    if (codeInUse(error)) throw new AppError("That branch code is already used by another clinic", 409, "CLINIC_CODE_IN_USE");
    throw error;
  }
  await writeAudit(req, { action: "clinic.updated", entity: "Clinic", entityId: clinic._id, before, after: clinic });
  return response(res, 200, "Clinic updated", clinic);
});

exports.setClinicActive = asyncHandler(async (req, res) => {
  const clinic = await Clinic.findById(req.params.id);
  if (!clinic) throw new AppError("Clinic not found", 404);
  if (!req.body.isActive) throw new AppError("Use the clinic deactivation endpoint to resolve future appointments", 422);
  const before = { isActive: clinic.isActive };
  const reactivatedDoctorUserIds = await Doctor.distinct("userId", {
    clinicId: clinic._id,
    disabledByClinic: true,
  });
  const reactivatedDoctorUsers = await User.find({
    _id: { $in: reactivatedDoctorUserIds },
    role: "doctor",
    disabledByClinic: true,
  }).select("_id").lean();
  clinic.isActive = true;
  await clinic.save();
  await ClinicStaff.updateMany(
    { clinicId: clinic._id, disabledByClinic: true },
    { $set: { isActive: true }, $unset: { disabledByClinic: 1 } },
  );
  await Doctor.updateMany(
    { clinicId: clinic._id, disabledByClinic: true },
    { $set: { isActive: true }, $unset: { disabledByClinic: 1 } },
  );
  await User.updateMany(
    { _id: { $in: reactivatedDoctorUsers.map((user) => user._id) } },
    { $set: { isActive: true }, $unset: { disabledByClinic: 1 }, $inc: { sessionVersion: 1 } },
  );
  await LoginSession.updateMany(
    { userId: { $in: reactivatedDoctorUsers.map((user) => user._id) }, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
  await writeAudit(req, {
    action: "clinic.reactivated",
    entity: "Clinic",
    entityId: clinic._id,
    before,
    after: { isActive: true, restoredClinicStaff: true },
    clinicId: clinic._id,
    flagged: true,
  });
  return response(res, 200, "Clinic reactivated", clinic);
});

exports.createSpecialization = asyncHandler(async (req, res) => {
  const specialization = await Specialization.create(req.body);
  await writeAudit(req, { action: "specialization.created", entity: "Specialization", entityId: specialization._id, after: specialization });
  return response(res, 201, "Specialization created", specialization);
});

exports.updateSpecialization = asyncHandler(async (req, res) => {
  const before = await Specialization.findById(req.params.id);
  if (!before) throw new AppError("Specialization not found", 404);
  const specialization = await Specialization.findByIdAndUpdate(req.params.id, { $set: req.body }, { returnDocument: "after", runValidators: true });
  await writeAudit(req, { action: "specialization.updated", entity: "Specialization", entityId: specialization._id, before, after: specialization });
  return response(res, 200, "Specialization updated", specialization);
});

exports.setSpecializationActive = asyncHandler(async (req, res) => {
  const specialization = await Specialization.findById(req.params.id);
  if (!specialization) throw new AppError("Specialization not found", 404);
  const before = { isActive: specialization.isActive };
  specialization.isActive = req.body.isActive;
  await specialization.save();
  await writeAudit(req, {
    action: specialization.isActive ? "specialization.reactivated" : "specialization.deactivated",
    entity: "Specialization",
    entityId: specialization._id,
    before,
    after: { isActive: specialization.isActive },
  });
  return response(res, 200, specialization.isActive ? "Specialization reactivated" : "Specialization deactivated", specialization);
});

exports.createService = asyncHandler(async (req, res) => {
  const clinicId = req.user.role === "super_admin" ? req.body.clinicId : ensureClinic(req);
  if (!(await Clinic.exists({ _id: clinicId, isActive: true }))) throw new AppError("Active clinic not found", 404);
  const service = await Service.create({ ...req.body, clinicId });
  await writeAudit(req, { action: "service.created", entity: "Service", entityId: service._id, clinicId, after: service });
  return response(res, 201, "Service created", service);
});

exports.updateService = asyncHandler(async (req, res) => {
  const filter = { _id: req.params.id };
  if (req.user.role !== "super_admin") filter.clinicId = ensureClinic(req);
  const before = await Service.findOne(filter);
  if (!before) throw new AppError("Service not found", 404);
  const updates = {};
  for (const key of ["name", "description", "durationMinutes", "price"]) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }
  const service = await Service.findOneAndUpdate(filter, { $set: updates }, { returnDocument: "after", runValidators: true });
  await writeAudit(req, { action: "service.updated", entity: "Service", entityId: service._id, before, after: service });
  return response(res, 200, "Service updated", service);
});

exports.deactivateService = asyncHandler(async (req, res) => {
  const filter = { _id: req.params.id };
  if (req.user.role !== "super_admin") filter.clinicId = ensureClinic(req);
  const service = await Service.findOne(filter);
  if (!service) throw new AppError("Service not found", 404);
  const before = snapshot(service);
  service.isActive = req.body.isActive ?? false;
  await service.save();
  await writeAudit(req, { action: service.isActive ? "service.reactivated" : "service.deactivated", entity: "Service", entityId: service._id, before, after: service });
  return response(res, 200, service.isActive ? "Service reactivated" : "Service deactivated", service);
});

exports.updateDoctor = asyncHandler(async (req, res) => {
  const filter = { _id: req.params.id };
  if (req.user.role !== "super_admin") filter.clinicId = ensureClinic(req);
  const doctor = await Doctor.findOne(filter);
  if (!doctor) throw new AppError("Doctor not found", 404);
  const before = snapshot(doctor);
  const fields = ["specializations", "biography", "consultationTypes", "serviceIds", "consultationDurationMinutes"];
  for (const field of fields) if (req.body[field] !== undefined) doctor[field] = req.body[field];
  await doctor.save();
  await writeAudit(req, { action: "doctor.updated", entity: "Doctor", entityId: doctor._id, before, after: doctor, clinicId: doctor.clinicId });
  return response(res, 200, "Doctor updated", doctor);
});

exports.reactivateDoctor = asyncHandler(async (req, res) => {
  const filter = { _id: req.params.id };
  if (req.user.role !== "super_admin") filter.clinicId = ensureClinic(req);
  const doctor = await Doctor.findOne(filter);
  if (!doctor) throw new AppError("Doctor not found", 404);
  if (await User.exists({ _id: doctor.userId, deletedAt: { $ne: null } })) throw new AppError("This doctor account was deleted and can no longer be reactivated", 422, "ACCOUNT_DELETED");
  const clinic = await Clinic.findOne({ _id: doctor.clinicId, isActive: true });
  if (!clinic) throw new AppError("Reactivate the clinic first", 422);
  const before = { isActive: doctor.isActive };
  doctor.isActive = true;
  await doctor.save();
  await User.updateOne({ _id: doctor.userId }, { $set: { isActive: true } });
  await writeAudit(req, { action: "doctor.reactivated", entity: "Doctor", entityId: doctor._id, before, after: { isActive: true }, clinicId: doctor.clinicId, flagged: true });
  return response(res, 200, "Doctor reactivated", doctor);
});
exports.updateStaff = asyncHandler(async (req, res) => {
  const membershipFilter = { _id: req.params.id };
  if (req.user.role !== "super_admin") membershipFilter.clinicId = ensureClinic(req);
  const membership = await ClinicStaff.findOne(membershipFilter);
  if (!membership) throw new AppError("Staff membership not found", 404);
  const user = await User.findById(membership.userId);
  if (!user) throw new AppError("Staff user not found", 404);
  if (req.body.isActive === true && !(await Clinic.exists({ _id: membership.clinicId, isActive: true }))) {
    throw new AppError("Cannot reactivate staff in an inactive clinic", 422);
  }
  const before = { membership: snapshot(membership), name: user.name, email: user.email, mobile: user.mobile };
  if (req.body.name !== undefined) user.name = req.body.name;
  if (req.body.mobile !== undefined) user.mobile = req.body.mobile;
  if (req.body.isActive !== undefined) {
    membership.isActive = req.body.isActive;
    if (!req.body.isActive) {
      user.sessionVersion += 1;
      await LoginSession.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
    }
  }
  await Promise.all([user.save(), membership.save()]);
  await writeAudit(req, { action: "clinic_staff.updated", entity: "ClinicStaff", entityId: membership._id, before, after: { membership, user: publicUser(user) }, clinicId: membership.clinicId });
  return response(res, 200, "Staff updated", { membership, user: publicUser(user) });
});

const createStaffAccount = async (req, { role, clinicId, doctorDetails }) => {
  if (req.user.role !== "super_admin") ensureClinic(req);
  if (!clinicId) throw new AppError("clinicId is required", 422);
  const clinic = await Clinic.findOne({ _id: clinicId, isActive: true }).select("name").lean();
  if (!clinic) throw new AppError("Active clinic not found", 404);
  if (await User.exists({ email: req.body.email })) {
    throw new AppError("An account with this email already exists", 409, "EMAIL_IN_USE");
  }
  if (req.body.mobile && await User.exists({ mobile: req.body.mobile })) {
    throw new AppError("That phone number is already used by another account", 409, "MOBILE_IN_USE");
  }
  if (req.body.nic && await User.exists({ nic: String(req.body.nic).toUpperCase() })) {
    throw new AppError("That NIC is already used by another account", 409, "NIC_IN_USE");
  }
  const password = randomPassword();
  const user = await User.create({
    name: req.body.name,
    email: req.body.email,
    mobile: req.body.mobile || undefined,
    nic: req.body.nic || undefined,
    role,
    passwordHash: await bcrypt.hash(password, 12),
    mustChangePassword: true,
    isActive: req.body.isActive !== false,
    clinicIds: [clinicId],
  });
  try {
    const membership = await ClinicStaff.create({ userId: user._id, clinicId, role, isActive: user.isActive });
    let doctor;
    if (role === "doctor") doctor = await Doctor.create({ ...doctorDetails, userId: user._id, clinicId });
    // The temporary password only reaches the person by email, so an account whose email fails
    // is useless: roll it back (below) and say why, instead of a bare 500.
    if (user.email) {
      try {
        await sendTemplate(user.email, temporaryPasswordEmail({ kind: "welcome", name: user.name, email: user.email, role, clinicName: clinic.name, password }));
      } catch (mailError) {
        console.error("Staff invite email failed:", mailError.message);
        throw new AppError(
          "We couldn't send the email with the temporary password, so the account wasn't created. Check the email (SMTP) settings under System settings, then try again.",
          503,
          "EMAIL_NOT_SENT",
        );
      }
    }
    await writeAudit(req, { action: `${role}.created`, entity: role === "doctor" ? "Doctor" : "ClinicStaff", entityId: doctor?._id || membership._id, clinicId, after: { user: publicUser(user), membership, doctor } });
    return { user, membership, doctor, temporaryPassword: password };
  } catch (error) {
    await ClinicStaff.deleteOne({ userId: user._id, clinicId });
    await Doctor.deleteOne({ userId: user._id });
    await User.deleteOne({ _id: user._id });
    throw error;
  }
};

exports.createDoctor = asyncHandler(async (req, res) => {
  const clinicId = req.user.role === "super_admin" ? req.body.clinicId : ensureClinic(req);
  const created = await createStaffAccount(req, { role: "doctor", clinicId, doctorDetails: req.body.doctor });
  return response(res, 201, "Doctor account created. Temporary password sent by email.", {
    user: publicUser(created.user),
    doctor: created.doctor,
    mustChangePassword: true,
  });
});

exports.createReceptionist = asyncHandler(async (req, res) => {
  const clinicId = req.user.role === "super_admin" ? req.body.clinicId : ensureClinic(req);
  const created = await createStaffAccount(req, { role: "receptionist", clinicId });
  return response(res, 201, "Receptionist account created. Temporary password sent by email.", { user: publicUser(created.user), membership: created.membership });
});

/**
 * Temporary passwords are emailed. Outside production (where emails only go to the console stub)
 * they are also returned, so the person testing can hand them over. Never returned in production.
 */
const devOnly = (temporaryPassword) => (process.env.NODE_ENV === "production" ? {} : { temporaryPassword });

exports.createClinicAdmin = asyncHandler(async (req, res) => {
  const created = await createStaffAccount(req, { role: "clinic_admin", clinicId: req.body.clinicId });
  return response(res, 201, "Clinic admin account created. Temporary password sent by email.", {
    user: publicUser(created.user),
    membership: created.membership,
    ...devOnly(created.temporaryPassword),
  });
});

/**
 * Clinic admin accounts (screen S4): search, clinic and status filters, sorting, paging; each row
 * carries its clinic and last sign-in. Also returns the active clinics for the clinic pickers.
 */
exports.listClinicAdmins = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const filter = { role: "clinic_admin", deletedAt: null };
  if (req.query.status === "active") filter.isActive = true;
  if (req.query.status === "inactive") filter.isActive = false;
  if (req.query.clinicId) {
    filter._id = { $in: await ClinicStaff.distinct("userId", { clinicId: req.query.clinicId, role: "clinic_admin" }) };
  }
  if (req.query.search) {
    const pattern = { $regex: req.query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    filter.$or = [{ name: pattern }, { email: pattern }, { mobile: pattern }];
  }
  const sortField = ["name", "email", "lastLoginAt", "createdAt"].includes(req.query.sortBy) ? req.query.sortBy : "name";
  const sort = { [sortField]: req.query.sortOrder === "desc" ? -1 : 1, _id: 1 };

  const [users, total, clinics] = await Promise.all([
    User.find(filter).sort(sort).collation({ locale: "en", strength: 2 }).skip(skip).limit(limit)
      .select("name email mobile nic isActive mustChangePassword lastLoginAt createdAt").lean(),
    User.countDocuments(filter),
    Clinic.find({ isActive: true }).select("name code").sort({ name: 1 }).lean(),
  ]);
  const memberships = await ClinicStaff.find({ userId: { $in: users.map((u) => u._id) }, role: "clinic_admin" })
    .sort({ isActive: -1, updatedAt: -1 })
    .populate("clinicId", "name code isActive")
    .lean();
  const clinicOf = new Map();
  for (const membership of memberships) {
    const key = String(membership.userId);
    if (!clinicOf.has(key) && membership.clinicId) {
      clinicOf.set(key, { id: membership.clinicId._id, name: membership.clinicId.name, code: membership.clinicId.code, isActive: membership.clinicId.isActive });
    }
  }
  return response(res, 200, "Clinic admins retrieved", {
    items: users.map((user) => ({ ...user, id: user._id, clinic: clinicOf.get(String(user._id)) || null })),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    filters: { clinics: clinics.map((clinic) => ({ id: clinic._id, name: clinic.name, code: clinic.code })) },
  });
});

const USER_ROLES = ["patient", "doctor", "receptionist", "clinic_admin", "super_admin"];

/** The clinic a user belongs to: staff through their active (else latest) membership, patients through clinicIds. */
async function clinicsFor(users) {
  const ids = users.map((u) => u._id);
  const [memberships, patientClinics] = await Promise.all([
    ClinicStaff.find({ userId: { $in: ids } }).sort({ isActive: -1, updatedAt: -1 }).populate("clinicId", "name code isActive").lean(),
    Clinic.find({ _id: { $in: users.flatMap((u) => u.clinicIds || []) } }).select("name code isActive").lean(),
  ]);
  const byId = new Map(patientClinics.map((c) => [String(c._id), c]));
  const result = new Map();
  for (const m of memberships) {
    const key = String(m.userId);
    if (!result.has(key) && m.clinicId) result.set(key, { id: m.clinicId._id, name: m.clinicId.name, code: m.clinicId.code, isActive: m.clinicId.isActive });
  }
  for (const user of users) {
    const first = (user.clinicIds || []).map((id) => byId.get(String(id))).find(Boolean);
    if (!result.has(String(user._id)) && first) result.set(String(user._id), { id: first._id, name: first.name, code: first.code, isActive: first.isActive });
  }
  return result;
}

/**
 * Every account (screen S5): search, role / status / clinic filters, sorting, paging. Each row has
 * its clinic and last sign-in. Also returns the active clinics for the filter and role pickers.
 */
exports.listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  // Deleted (anonymised) accounts are gone from every list; their history still shows "Deleted user".
  const filter = { deletedAt: null };
  if (USER_ROLES.includes(req.query.role)) filter.role = req.query.role;
  if (req.query.status === "active" || req.query.isActive === "true") filter.isActive = true;
  if (req.query.status === "inactive" || req.query.isActive === "false") filter.isActive = false;
  if (req.query.clinicId) {
    const staffIds = await ClinicStaff.distinct("userId", { clinicId: req.query.clinicId });
    filter.$and = [{ $or: [{ _id: { $in: staffIds } }, { clinicIds: req.query.clinicId }] }];
  }
  if (req.query.search) {
    const pattern = { $regex: escapeRegex(req.query.search), $options: "i" };
    (filter.$and ||= []).push({ $or: [{ name: pattern }, { email: pattern }, { mobile: pattern }, { patientId: pattern }, { nic: pattern }] });
  }
  const sortField = ["name", "email", "role", "lastLoginAt", "createdAt"].includes(req.query.sortBy) ? req.query.sortBy : "name";
  const sort = { [sortField]: req.query.sortOrder === "desc" ? -1 : 1, _id: 1 };

  const [users, total, clinics] = await Promise.all([
    User.find(filter).sort(sort).collation({ locale: "en", strength: 2 }).skip(skip).limit(limit)
      .select("name email mobile patientId role isActive mustChangePassword mfaEnabled lastLoginAt clinicIds createdAt").lean(),
    User.countDocuments(filter),
    Clinic.find({ isActive: true }).select("name code").sort({ name: 1 }).lean(),
  ]);
  const clinicOf = await clinicsFor(users);
  return response(res, 200, "Users retrieved", {
    items: users.map(({ clinicIds, ...user }) => ({ ...user, id: user._id, clinic: clinicOf.get(String(user._id)) || null })),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    filters: { clinics: clinics.map((clinic) => ({ id: clinic._id, name: clinic.name, code: clinic.code })) },
  });
});

/** One account for the S5 detail panel: profile, clinic memberships, open sessions and, for doctors, future bookings. */
exports.getUserDetail = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id)
    .select("name email mobile nic dateOfBirth patientId role isActive isProfileComplete mustChangePassword mfaEnabled lastLoginAt clinicIds createdAt updatedAt")
    .lean();
  if (!user) throw new AppError("User not found", 404);
  const [memberships, activeSessions, doctor, patientClinics] = await Promise.all([
    ClinicStaff.find({ userId: user._id }).sort({ isActive: -1, updatedAt: -1 }).populate("clinicId", "name code isActive").lean(),
    LoginSession.countDocuments({ userId: user._id, revokedAt: null, expiresAt: { $gt: new Date() } }),
    Doctor.findOne({ userId: user._id }).select("isActive clinicId").lean(),
    user.role === "patient" ? Clinic.find({ _id: { $in: user.clinicIds || [] } }).select("name code isActive").lean() : [],
  ]);
  const upcomingAppointments = doctor
    ? await Appointment.countDocuments({ doctorId: doctor._id, startsAt: { $gt: new Date() }, status: { $in: ["pending", "confirmed", "arrived", "in_progress"] } })
    : 0;
  const { clinicIds, ...rest } = user;
  return response(res, 200, "User retrieved", {
    ...rest,
    id: user._id,
    activeSessions,
    clinics: user.role === "patient"
      ? patientClinics.map((c) => ({ id: c._id, name: c.name, code: c.code, isActive: c.isActive, role: "patient", membershipActive: true }))
      : memberships.filter((m) => m.clinicId).map((m) => ({ id: m.clinicId._id, name: m.clinicId.name, code: m.clinicId.code, isActive: m.clinicId.isActive, role: m.role, membershipActive: m.isActive })),
    doctor: doctor ? { id: doctor._id, isActive: doctor.isActive, upcomingAppointments } : null,
  });
});

/** Move a clinic admin to another clinic (S4 "Reassign clinic"). Their sessions end so the new scope applies. */
exports.reassignClinicAdmin = asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, role: "clinic_admin", deletedAt: null });
  if (!user) throw new AppError("Clinic admin not found", 404);
  const clinic = await Clinic.findOne({ _id: req.body.clinicId, isActive: true }).select("name code");
  if (!clinic) throw new AppError("Choose an active clinic", 422, "CLINIC_INACTIVE");
  const previous = await ClinicStaff.findOne({ userId: user._id, role: "clinic_admin", isActive: true }).select("clinicId");
  if (previous && String(previous.clinicId) === String(clinic._id)) {
    throw new AppError("This admin already manages that clinic", 409, "SAME_CLINIC");
  }
  await ClinicStaff.updateMany({ userId: user._id, role: "clinic_admin", clinicId: { $ne: clinic._id } }, { $set: { isActive: false } });
  await ClinicStaff.updateOne(
    { userId: user._id, clinicId: clinic._id },
    { $set: { role: "clinic_admin", isActive: user.isActive }, $unset: { disabledByClinic: 1 } },
    { upsert: true },
  );
  user.clinicIds = [clinic._id];
  user.sessionVersion += 1;
  await user.save();
  await LoginSession.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  await writeAudit(req, {
    action: "clinic_admin.reassigned",
    entity: "User",
    entityId: user._id,
    before: { clinicId: previous?.clinicId },
    after: { clinicId: clinic._id },
    clinicId: clinic._id,
    flagged: true,
  });
  return response(res, 200, `Now managing ${clinic.name}`, { id: user._id, clinic: { id: clinic._id, name: clinic.name, code: clinic.code } });
});

exports.updatePatient = asyncHandler(async (req, res) => {
  const filter = { _id: req.params.id, role: "patient" };
  if (req.user.role !== "super_admin") {
    const clinicId = ensureClinic(req);
    if (!(await Appointment.exists({ patientId: req.params.id, clinicId }))) throw new AppError("Patient not found in this clinic", 404);
  }
  const before = await User.findOne(filter);
  if (!before) throw new AppError("Patient not found", 404);
  const allowed = {};
  for (const key of ["name", "dateOfBirth", "notificationPreferences"]) {
    if (req.body[key] !== undefined) allowed[key] = req.body[key];
  }
  const patient = await User.findOneAndUpdate(filter, { $set: allowed }, { returnDocument: "after", runValidators: true })
    .select("name email mobile nic dateOfBirth patientId role isActive isProfileComplete notificationPreferences createdAt updatedAt");
  await writeAudit(req, { action: "patient.updated", entity: "User", entityId: patient._id, before, after: patient });
  return response(res, 200, "Patient updated", patient);
});

exports.changeRole = asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, deletedAt: null }).select("+passwordHash");
  if (!user) throw new AppError("User not found", 404);
  if (user.role === "super_admin" || req.body.role === "super_admin") throw new AppError("Super admin role cannot be changed through this endpoint", 403, "PROTECTED_ACCOUNT");
  if (!user.isActive) throw new AppError("Reactivate this account before changing its role", 422, "ACCOUNT_INACTIVE");
  const before = publicUser(user);
  const previousRole = user.role;
  let doctor;
  if (req.body.role === "doctor") {
    doctor = await Doctor.findOne({ userId: user._id });
    if (!doctor) throw new AppError("This person has no doctor profile yet. Add them as a doctor from the clinic first.", 422, "DOCTOR_PROFILE_REQUIRED");
    if (req.body.clinicId && String(req.body.clinicId) !== String(doctor.clinicId)) throw new AppError("clinicId does not match the doctor profile", 422);
    req.body.clinicId = doctor.clinicId;
  }
  if (["doctor", "receptionist", "clinic_admin"].includes(req.body.role)) {
    if (!req.body.clinicId) throw new AppError("Choose the clinic for this role", 422, "CLINIC_REQUIRED");
    const current = await ClinicStaff.findOne({ userId: user._id, isActive: true }).select("clinicId").lean();
    if (previousRole === req.body.role && current && String(current.clinicId) === String(req.body.clinicId)) {
      throw new AppError("They already have this role at this clinic", 422, "SAME_ROLE");
    }
    if (!(await Clinic.exists({ _id: req.body.clinicId, isActive: true }))) throw new AppError("Choose an active clinic", 422, "CLINIC_INACTIVE");
    await ClinicStaff.updateMany({ userId: user._id }, { $set: { isActive: false } });
    await ClinicStaff.findOneAndUpdate(
      { userId: user._id, clinicId: req.body.clinicId },
      { $set: { userId: user._id, clinicId: req.body.clinicId, role: req.body.role, isActive: true } },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    );
  } else {
    await ClinicStaff.updateMany({ userId: user._id }, { $set: { isActive: false } });
  }
  if (previousRole === "doctor" && req.body.role !== "doctor") await Doctor.updateOne({ userId: user._id }, { $set: { isActive: false } });
  if (req.body.role === "doctor") await Doctor.updateOne({ userId: user._id }, { $set: { isActive: true } });
  let temporaryPassword;
  if (req.body.role === "patient") {
    user.passwordHash = undefined;
    user.mustChangePassword = false;
  } else {
    temporaryPassword = randomPassword();
    user.passwordHash = await bcrypt.hash(temporaryPassword, 12);
    user.mustChangePassword = true;
  }
  user.role = req.body.role;
  user.sessionVersion += 1;
  await user.save();
  await LoginSession.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  await writeAudit(req, { action: "user.role.changed", entity: "User", entityId: user._id, before, after: publicUser(user), flagged: true });
  if (temporaryPassword && user.email) {
    await sendTemplate(user.email, temporaryPasswordEmail({ kind: "role", name: user.name, email: user.email, role: user.role, password: temporaryPassword }));
  }
  return response(res, 200, "Role updated and sessions revoked", { user: publicUser(user), email: user.email, ...(temporaryPassword ? devOnly(temporaryPassword) : {}) });
});

/**
 * Move a staff member (clinic admin, reception, doctor) to another clinic, keeping their role.
 * Doctors: upcoming bookings at the old clinic must be cancelled first (strategy "cancel"), their
 * weekly schedule and open slots there are switched off, and their services are cleared, because
 * schedules and services belong to a clinic. The new clinic admin sets them up again.
 * Every session ends so the person signs in to the new clinic.
 */
exports.changeUserClinic = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError("User not found", 404);
  if (!["clinic_admin", "receptionist", "doctor"].includes(user.role)) {
    throw new AppError("Only clinic staff belong to a clinic", 422, "NOT_CLINIC_STAFF");
  }
  if (!user.isActive) throw new AppError("Reactivate this account before moving it to another clinic", 422, "ACCOUNT_INACTIVE");
  const clinic = await Clinic.findOne({ _id: req.body.clinicId, isActive: true }).select("name code");
  if (!clinic) throw new AppError("Choose an active clinic", 422, "CLINIC_INACTIVE");
  const current = await ClinicStaff.findOne({ userId: user._id, isActive: true }).select("clinicId").lean();
  const doctor = user.role === "doctor" ? await Doctor.findOne({ userId: user._id }) : null;
  if (user.role === "doctor" && !doctor) throw new AppError("This doctor has no doctor profile", 422, "DOCTOR_PROFILE_REQUIRED");
  const fromClinicId = doctor?.clinicId || current?.clinicId || null;
  if (fromClinicId && String(fromClinicId) === String(clinic._id)) {
    throw new AppError(`They already work at ${clinic.name}`, 409, "SAME_CLINIC");
  }

  let cancelled = 0;
  if (doctor) {
    const upcoming = await Appointment.find({
      doctorId: doctor._id,
      startsAt: { $gt: new Date() },
      status: { $in: ["pending", "confirmed", "arrived", "in_progress"] },
    }).select("_id clinicId").lean();
    if (upcoming.length && req.body.strategy !== "cancel") {
      return response(res, 409, "Upcoming appointments must be cancelled before the move", { upcomingAppointments: upcoming.length });
    }
    for (const appointment of upcoming) {
      await cancelAppointment({ appointmentId: appointment._id, actor: req.user, reason: "Doctor moved to another clinic", clinicId: appointment.clinicId, enforcePolicy: false });
    }
    cancelled = upcoming.length;
    const { DoctorAvailability } = require("../models");
    await DoctorAvailability.updateMany({ doctorId: doctor._id, isActive: true }, { $set: { isActive: false } });
    await TimeSlot.deleteMany({ doctorId: doctor._id, startsAt: { $gt: new Date() }, status: { $in: ["available", "held", "blocked"] } });
    doctor.clinicId = clinic._id;
    doctor.serviceIds = [];
    doctor.isActive = true;
    doctor.disabledByClinic = false;
    await doctor.save();
  }

  await ClinicStaff.updateMany({ userId: user._id, clinicId: { $ne: clinic._id } }, { $set: { isActive: false } });
  await ClinicStaff.updateOne(
    { userId: user._id, clinicId: clinic._id },
    { $set: { role: user.role, isActive: true }, $unset: { disabledByClinic: 1 } },
    { upsert: true },
  );
  user.clinicIds = [clinic._id];
  user.sessionVersion += 1;
  await user.save();
  await LoginSession.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  await writeAudit(req, {
    action: "user.clinic.changed",
    entity: "User",
    entityId: user._id,
    before: { clinicId: fromClinicId, role: user.role },
    after: { clinicId: clinic._id, role: user.role, cancelledAppointments: cancelled },
    clinicId: clinic._id,
    flagged: true,
  });
  return response(res, 200, `Moved to ${clinic.name}`, {
    id: user._id,
    clinic: { id: clinic._id, name: clinic.name, code: clinic.code },
    cancelledAppointments: cancelled,
  });
});

exports.resetUserPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, deletedAt: null });
  if (!user || user.role === "patient") throw new AppError("Staff account not found", 404);
  const before = { mustChangePassword: user.mustChangePassword, sessionVersion: user.sessionVersion };
  const temporaryPassword = randomPassword();
  user.passwordHash = await bcrypt.hash(temporaryPassword, 12);
  user.mustChangePassword = true;
  user.sessionVersion += 1;
  await user.save();
  await LoginSession.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  await writeAudit(req, { action: "user.password.reset", entity: "User", entityId: user._id, before, after: { mustChangePassword: true, sessionVersion: user.sessionVersion }, flagged: true });
  if (user.email) await sendTemplate(user.email, temporaryPasswordEmail({ kind: "reset", name: user.name, email: user.email, role: user.role, password: temporaryPassword }));
  return response(res, 200, "Temporary password sent to the user", { email: user.email, ...devOnly(temporaryPassword) });
});

exports.forceLogout = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError("User not found", 404);
  user.sessionVersion += 1;
  await user.save();
  await LoginSession.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  await writeAudit(req, { action: "user.sessions.revoked", entity: "User", entityId: user._id, flagged: true });
  return response(res, 200, "All user sessions revoked", null);
});

exports.setUserActive = asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, deletedAt: null });
  if (!user || user.role === "super_admin") throw new AppError("User not found or protected", 404);
  if (user.role === "doctor") throw new AppError("Use the doctor deactivation endpoint to resolve future appointments", 422);
  const before = { isActive: user.isActive, sessionVersion: user.sessionVersion };
  user.isActive = req.body.isActive;
  user.sessionVersion += 1;
  await user.save();
  await LoginSession.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  if (!user.isActive) await ClinicStaff.updateMany({ userId: user._id }, { $set: { isActive: false } });
  if (user.isActive) {
    const activeClinicIds = await Clinic.distinct("_id", { isActive: true });
    await ClinicStaff.updateMany(
      { userId: user._id, clinicId: { $in: activeClinicIds }, disabledByClinic: { $ne: true } },
      { $set: { isActive: true } },
    );
  }
  await writeAudit(req, { action: user.isActive ? "user.reactivated" : "user.deactivated", entity: "User", entityId: user._id, before, after: { isActive: user.isActive, sessionVersion: user.sessionVersion }, flagged: !user.isActive });
  return response(res, 200, user.isActive ? "User reactivated" : "User deactivated", publicUser(user));
});

exports.deactivateDoctor = asyncHandler(async (req, res) => {
  const filter = { _id: req.params.id };
  if (req.user.role !== "super_admin") filter.clinicId = ensureClinic(req);
  const doctor = await Doctor.findOne(filter);
  if (!doctor) throw new AppError("Doctor not found", 404);
  const upcoming = await Appointment.find({
    doctorId: doctor._id,
    startsAt: { $gt: new Date() },
    status: { $in: ["pending", "confirmed", "arrived", "in_progress"] },
  }).populate("patientId", "name email mobile").lean();
  if (upcoming.length && !["cancel", "reschedule"].includes(req.body.strategy)) {
    return response(res, 409, "Future appointments require a resolution strategy", { affectedAppointments: upcoming });
  }
  if (upcoming.length && req.body.strategy === "reschedule") {
    const mappings = new Map((req.body.reschedules || []).map((item) => [String(item.appointmentId), item.slotId]));
    if (upcoming.some((item) => !mappings.has(String(item._id)))) {
      throw new AppError("Provide a replacement slot for every affected appointment", 422);
    }
    for (const appointment of upcoming) {
      const targetSlot = await TimeSlot.findById(mappings.get(String(appointment._id))).select("doctorId");
      if (!targetSlot || String(targetSlot.doctorId) === String(doctor._id)) {
        throw new AppError("Replacement slots must belong to another active doctor", 422);
      }
      await rescheduleAppointment({
        appointmentId: appointment._id,
        newSlotId: mappings.get(String(appointment._id)),
        actor: req.user,
        clinicId: req.user.role === "super_admin" ? undefined : ensureClinic(req),
        allowDifferentDoctor: true,
      });
    }
  }
  const before = snapshot(doctor);
  doctor.isActive = false;
  await doctor.save();
  const doctorUser = await User.findById(doctor.userId);
  if (doctorUser) {
    doctorUser.isActive = false;
    doctorUser.sessionVersion += 1;
    await doctorUser.save();
    await LoginSession.updateMany({ userId: doctorUser._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  }
  await writeAudit(req, { action: "doctor.deactivated", entity: "Doctor", entityId: doctor._id, before, after: doctor, clinicId: doctor.clinicId, flagged: true });
  if (req.body.strategy === "cancel") {
    for (const appointment of upcoming) {
      await cancelAppointment({ appointmentId: appointment._id, actor: req.user, reason: "Doctor deactivated", clinicId: doctor.clinicId, enforcePolicy: false });
    }
  }
  return response(res, 200, "Doctor deactivated", { doctor, affectedAppointmentCount: upcoming.length });
});

exports.deactivatePatient = asyncHandler(async (req, res) => {
  const patient = await User.findOne({ _id: req.params.id, role: "patient", deletedAt: null });
  if (!patient) throw new AppError("Patient not found", 404);
  if (req.user.role !== "super_admin" && !(await Appointment.exists({ patientId: patient._id, clinicId: ensureClinic(req) }))) {
    throw new AppError("Patient not found in this clinic", 404);
  }
  const before = publicUser(patient);
  patient.isActive = req.body.isActive;
  patient.sessionVersion += 1;
  await patient.save();
  await LoginSession.updateMany({ userId: patient._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  await writeAudit(req, { action: req.body.isActive ? "patient.reactivated" : "patient.deactivated", entity: "User", entityId: patient._id, before, after: publicUser(patient), flagged: !req.body.isActive });
  return response(res, 200, req.body.isActive ? "Patient reactivated" : "Patient deactivated", publicUser(patient));
});

exports.validators = {
  clinic: [
    body("name").trim().isLength({ min: 2, max: 120 }),
    body("code").trim().isLength({ min: 2, max: 16 }),
    body("timezone").optional().custom((value) => {
      try {
        new Intl.DateTimeFormat("en-US", { timeZone: value });
        return true;
      } catch {
        return false;
      }
    }),
    body("email").optional().isEmail().normalizeEmail(),
    body("address").optional().isString().trim().isLength({ max: 300 }),
    body("city").optional().isString().trim().isLength({ max: 100 }),
    body("phone").optional({ values: "falsy" }).trim().matches(/^\+?[0-9\s()-]{7,20}$/),
    body("location").optional({ values: "null" }).isObject(),
    body("location.lat").optional({ values: "null" }).isFloat({ min: -90, max: 90 }).toFloat(),
    body("location.lng").optional({ values: "null" }).isFloat({ min: -180, max: 180 }).toFloat(),
    body("openingHours").optional().isArray(),
    body("openingHours.*.dayOfWeek").optional().isInt({ min: 0, max: 6 }).toInt(),
    body("openingHours.*.open").optional().matches(/^([01]\d|2[0-3]):[0-5]\d$/),
    body("openingHours.*.close").optional().matches(/^([01]\d|2[0-3]):[0-5]\d$/),
    body("openingHours.*.isClosed").optional().isBoolean().toBoolean(),
    body("holidays").optional().isArray(),
    body("holidays.*").optional().isISO8601().toDate(),
  ],
  specialization: [body("name").trim().notEmpty()],
  service: [body("name").trim().isLength({ min: 2, max: 120 }), body("durationMinutes").isInt({ min: 5, max: 240 }).toInt(), body("price").optional().isFloat({ min: 0 }).toFloat(), body("clinicId").optional().isMongoId()],
  staff: [
    body("name").trim().isLength({ min: 2, max: 120 }),
    body("email").isEmail().normalizeEmail(),
    body("mobile").optional({ values: "falsy" }).matches(/^\+?[0-9\s()-]{7,20}$/),
    body("nic").optional({ values: "falsy" }).trim().matches(/^\d{9}[VvXx]$|^\d{12}$/).toUpperCase(),
    body("isActive").optional().isBoolean().toBoolean(),
  ],
  doctor: [
    body("doctor").optional().isObject(),
    body("doctor.specializations").optional().isArray(),
    body("doctor.specializations.*").optional().isMongoId(),
    body("doctor.consultationTypes").optional().isArray(),
    body("doctor.consultationTypes.*").optional().isIn(["in_person", "online"]),
    body("doctor.consultationDurationMinutes").optional().isInt({ min: 5, max: 240 }).toInt(),
  ],
  doctorUpdate: [
    body("specializations").optional().isArray(),
    body("specializations.*").optional().isMongoId(),
    body("serviceIds").optional().isArray(),
    body("serviceIds.*").optional().isMongoId(),
    body("consultationTypes").optional().isArray(),
    body("consultationTypes.*").optional().isIn(["in_person", "online"]),
    body("consultationDurationMinutes").optional().isInt({ min: 5, max: 240 }).toInt(),
    body("biography").optional().isString().isLength({ max: 5000 }),
  ],
  staffUpdate: [
    body("name").optional().trim().isLength({ min: 2, max: 120 }),
    body("mobile").optional().trim().isLength({ min: 7, max: 20 }),
    body("isActive").optional().isBoolean().toBoolean(),
  ],
  patientUpdate: [
    body("name").optional().trim().isLength({ min: 2, max: 120 }),
    body("dateOfBirth").optional().isISO8601().toDate(),
    body("notificationPreferences").optional().isObject(),
    body("notificationPreferences.email").optional().isBoolean().toBoolean(),
    body("notificationPreferences.sms").optional().isBoolean().toBoolean(),
    body("notificationPreferences.inApp").optional().isBoolean().toBoolean(),
    body("email").not().exists(),
    body("mobile").not().exists(),
  ],
  role: [body("role").isIn(["patient", "doctor", "receptionist", "clinic_admin"]), body("clinicId").optional().isMongoId()],
  reset: [body("isActive").isBoolean().toBoolean()],
  deactivation: [
    body("strategy").optional().isIn(["cancel", "reschedule"]),
    body("reschedules").optional().isArray(),
    body("reschedules.*.appointmentId").optional().isMongoId(),
    body("reschedules.*.slotId").optional().isMongoId(),
  ],
  deactivation: [
    body("strategy").optional().isIn(["cancel", "reschedule"]),
    body("reschedules").optional().isArray(),
    body("reschedules.*.appointmentId").optional().isMongoId(),
    body("reschedules.*.slotId").optional().isMongoId(),
  ],
  active: [body("isActive").isBoolean().toBoolean()],
};

// Shared with the clinic admin staff screens (CA-3, CA-4).
exports.createStaffAccount = createStaffAccount;
exports.devOnly = devOnly;
exports.publicUser = publicUser;
exports.randomPassword = randomPassword;
