const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const speakeasy = require("speakeasy");
const QRCode = require("qrcode");
const { body } = require("express-validator");
const { User, LoginSession, Clinic, ClinicStaff, Doctor } = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const { writeAudit } = require("../services/auditService");
const { sendEmail } = require("../services/emailService");
const { sendSms, smsEnabled } = require("../services/smsService");
const { issueSession, rotateSession } = require("../services/tokenService");
const { runInBackground } = require("../services/notificationService");
const settings = require("../services/settingsService");
const { maintenanceError } = require("../middleware/maintenance");

const staffRoles = ["doctor", "receptionist", "clinic_admin"];
const otpExpiry = () => new Date(Date.now() + settings.get("security.otpExpiryMinutes") * 60_000);
const makeOtp = () => String(crypto.randomInt(100000, 1000000));
const challengeFor = async (user, purpose, { rememberMe = false } = {}) => {
  const jti = crypto.randomUUID();
  user.mfaChallengeId = jti;
  user.mfaChallengeExpiresAt = new Date(Date.now() + 5 * 60_000);
  await user.save();
  return jwt.sign(
    { sub: String(user._id), purpose, sv: user.sessionVersion, jti, rm: Boolean(rememberMe) },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: "5m" },
  );
};
const challengeUser = async (token, purpose) => {
  let claims;
  try {
    claims = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
  } catch {
    throw new AppError("Invalid or expired MFA challenge", 401);
  }
  if (claims.purpose !== purpose) throw new AppError("Invalid MFA challenge", 401);
  const user = await User.findById(claims.sub)
    .select("+mfaSecret +mfaPendingSecret +backupCodeHashes +mfaChallengeId +mfaChallengeExpiresAt");
  if (!user || user.role !== "super_admin" || !user.isActive || user.sessionVersion !== claims.sv
    || user.mfaChallengeId !== claims.jti || !user.mfaChallengeExpiresAt
    || user.mfaChallengeExpiresAt <= new Date()) {
    throw new AppError("Invalid MFA challenge", 401);
  }
  if (user.lockUntil && user.lockUntil > new Date()) throw new AppError("Account temporarily locked", 423);
  return user;
};
const consumeMfaChallenge = async (user, token) => {
  const claims = jwt.decode(token);
  const consumed = await User.updateOne(
    { _id: user._id, mfaChallengeId: claims.jti, mfaChallengeExpiresAt: { $gt: new Date() } },
    { $unset: { mfaChallengeId: 1, mfaChallengeExpiresAt: 1 } },
  );
  if (!consumed.modifiedCount) throw new AppError("MFA challenge has already been used", 401);
  user.mfaChallengeId = undefined;
  user.mfaChallengeExpiresAt = undefined;
};
const safeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  mobile: user.mobile,
  role: user.role,
  patientId: user.role === "patient" ? user.patientId : undefined,
  mustChangePassword: user.mustChangePassword,
  isProfileComplete: user.isProfileComplete,
  avatarVersion: avatarVersion(user),
});
/** Changes whenever the profile photo does, so the browser refetches it; null without a photo. */
const avatarVersion = (user) => (user.avatarUpdatedAt ? new Date(user.avatarUpdatedAt).getTime().toString(36) : null);
const rememberMeFromChallenge = (token) => Boolean(jwt.decode(token)?.rm);
const maskEmail = (email) => {
  if (!email) return null;
  const [name, domain] = email.split("@");
  return `${name.slice(0, 1)}${"*".repeat(Math.max(1, name.length - 1))}@${domain}`;
};
// "+94771234512" → "07*****12" (local format, as people recognise their own number).
const maskMobile = (mobile) => {
  if (!mobile) return null;
  const local = mobile.replace(/[\s()-]/g, "").replace(/^\+94/, "0");
  return `${local.slice(0, 2)}${"*".repeat(Math.max(3, local.length - 4))}${local.slice(-2)}`;
};
const verifyLoginAllowed = (user) => {
  if (!user.isActive) throw new AppError("Account is inactive", 403);
  if (user.lockUntil && user.lockUntil > new Date()) throw new AppError("Account temporarily locked", 423);
};
const failedLogin = async (req, user, entity = "User") => {
  if (user) {
    user.failedLoginAttempts += 1;
    if (user.failedLoginAttempts >= settings.get("security.maxFailedLogins")) {
      user.lockUntil = new Date(Date.now() + settings.get("security.lockoutMinutes") * 60_000);
      user.failedLoginAttempts = 0;
    }
    await user.save();
  }
  await writeAudit(req, {
    action: "auth.login.failed",
    entity,
    entityId: user?._id,
    after: { failedLoginAttempts: user?.failedLoginAttempts, locked: Boolean(user?.lockUntil) },
    flagged: true,
  });
};
/**
 * Send a 6-digit code. With SMS switched off, a code meant for the account's own mobile goes to its
 * email instead; a code for a NEW mobile number (contact change) can't be sent at all. Returns the
 * channel actually used.
 */
const sendOtp = async (user, purpose, requested = "email", destination) => {
  let channel = requested;
  if (channel === "sms" && !smsEnabled()) {
    if (destination || !user.email) throw new AppError("Text messages are switched off at the moment, so we can't send a code to a mobile number. Please use email, or ask the clinic.", 503, "SMS_DISABLED");
    channel = "email";
  }
  const cooldown = settings.get("security.otpResendCooldownSeconds");
  if (user.otpLastSentAt && Date.now() - user.otpLastSentAt.getTime() < cooldown * 1000) {
    throw new AppError("Please wait before requesting another code", 429);
  }
  const recipient = destination || (channel === "email" ? user.email : user.mobile);
  if (!recipient) throw new AppError("No contact address is available", 400);
  const code = makeOtp();
  user.otpHash = await bcrypt.hash(code, 12);
  user.otpExpiresAt = otpExpiry();
  user.otpAttempts = 0;
  user.otpPurpose = purpose;
  user.otpLastSentAt = new Date();
  await user.save();
  if (channel === "sms") await sendSms(recipient, `Your MediLink verification code is ${code}`);
  else await sendEmail(recipient, "MediLink verification code", `Your verification code is ${code}. It expires shortly.`);
  return channel;
};
const checkOtp = async (user, code, purpose, req) => {
  if (!user.otpHash || user.otpPurpose !== purpose || !user.otpExpiresAt || user.otpExpiresAt < new Date()) {
    await writeAudit(req, { action: "auth.otp.failed", entity: "User", entityId: user._id, flagged: true });
    throw new AppError("Invalid or expired verification code", 400, "OTP_INVALID");
  }
  // Too many wrong codes invalidates the code (the user asks for a new one). It never locks the
  // account: otherwise anyone who knows a Patient ID could lock that patient out.
  if (user.otpAttempts >= settings.get("security.otpMaxAttempts")) {
    user.otpHash = undefined;
    user.otpExpiresAt = undefined;
    await user.save();
    await writeAudit(req, { action: "auth.otp.exhausted", entity: "User", entityId: user._id, flagged: true });
    throw new AppError("Too many incorrect codes. Request a new code.", 400, "OTP_EXHAUSTED");
  }
  const valid = await bcrypt.compare(code, user.otpHash);
  if (!valid) {
    user.otpAttempts += 1;
    const exhausted = user.otpAttempts >= settings.get("security.otpMaxAttempts");
    if (exhausted) {
      user.otpHash = undefined;
      user.otpExpiresAt = undefined;
    }
    await user.save();
    await writeAudit(req, { action: "auth.otp.failed", entity: "User", entityId: user._id, after: { otpAttempts: user.otpAttempts }, flagged: true });
    if (exhausted) throw new AppError("Too many incorrect codes. Request a new code.", 400, "OTP_EXHAUSTED");
    throw new AppError("Invalid or expired verification code", 400, "OTP_INVALID");
  }
  user.otpHash = undefined;
  user.otpExpiresAt = undefined;
  user.otpPurpose = undefined;
  user.otpAttempts = 0;
  await user.save();
};

exports.patientRegister = asyncHandler(async (req, res) => {
  const { name, email, nic, mobile, dateOfBirth, gender } = req.body;
  const duplicate = await User.findOne({
    $or: [{ email: email.toLowerCase() }, { nic: nic.toUpperCase() }, { mobile }],
  }).select("patientId name email mobile nic role");
  if (duplicate) {
    return response(res, 409, "An existing patient matches these details", {
      duplicateWarning: true,
      matchedFields: [
        ...(duplicate.email === email.toLowerCase() ? ["email"] : []),
        ...(duplicate.nic === nic.toUpperCase() ? ["nic"] : []),
        ...(duplicate.mobile === mobile ? ["mobile"] : []),
      ],
      // Reception (the clinic-scoped staff route) gets the matching patient so it can book for them
      // instead of creating a duplicate. The public registration form never learns who matched.
      ...(req.clinicId && duplicate.role === "patient" ? {
        existingPatient: {
          id: duplicate._id,
          name: duplicate.name,
          patientId: duplicate.patientId,
          email: maskEmail(duplicate.email),
          mobile: maskMobile(duplicate.mobile),
        },
      } : {}),
    });
  }
  let patient;
  try {
    patient = await User.create({
      name,
      email,
      nic,
      mobile,
      dateOfBirth,
      gender: gender || undefined,
      role: "patient",
      isProfileComplete: false,
      clinicIds: req.clinicId ? [req.clinicId] : [],
      // Starts the "Resend ID" cooldown: the ID is being sent right now.
      patientIdLastSentAt: new Date(),
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
    return response(res, 409, "An existing patient matches these details", { duplicateWarning: true, matchedFields: ["email", "nic", "mobile"] });
  }
  const patientIdText = `Your MediLink Patient ID is ${patient.patientId}`;
  await writeAudit(req, { action: "patient.register", entity: "User", entityId: patient._id, after: patient });
  // The ID is also shown on screen, so a slow or failing SMS/email provider must not fail registration.
  if (patient.email) runInBackground("patient-id-email", () => sendEmail(patient.email, "Your MediLink Patient ID", patientIdText));
  if (patient.mobile) runInBackground("patient-id-sms", () => sendSms(patient.mobile, patientIdText));
  return response(res, 201, "Patient registered. Patient ID sent to registered contacts.", safeUser(patient));
});

exports.patientLogin = asyncHandler(async (req, res) => {
  const user = await User.findOne({ role: "patient", patientId: req.body.patientId })
    .select("+otpHash");
  if (!user || (user.lockUntil && user.lockUntil > new Date())) {
    await failedLogin(req, user, "Patient");
    throw new AppError("Invalid Patient ID or account temporarily locked", 401);
  }
  verifyLoginAllowed(user);
  const channel = await sendOtp(user, "patient_login", req.body.channel === "sms" ? "sms" : "email");
  await writeAudit(req, { action: "auth.patient.otp_sent", entity: "User", entityId: user._id });
  return response(res, 200, "Verification code sent", {
    channel,
    destination: channel === "sms" ? "mobile" : "email",
    maskedDestination: channel === "sms" ? maskMobile(user.mobile) : maskEmail(user.email),
  });
});

exports.patientVerifyOtp = asyncHandler(async (req, res) => {
  const user = await User.findOne({ role: "patient", patientId: req.body.patientId }).select("+otpHash");
  if (!user) throw new AppError("Invalid or expired verification code", 401);
  verifyLoginAllowed(user);
  await checkOtp(user, req.body.otp, "patient_login", req);
  const firstLogin = !user.lastLoginAt;
  user.failedLoginAttempts = 0;
  user.lockUntil = undefined;
  user.lastLoginAt = new Date();
  await user.save();
  const tokens = await issueSession(user, req, { rememberMe: req.body.rememberMe === true });
  // firstLogin lets the app show "Complete profile" (P3) once, right after the first sign-in.
  return response(res, 200, "Login successful", { ...tokens, user: safeUser(user), firstLogin });
});

exports.resendPatientId = asyncHandler(async (req, res) => {
  const user = await User.findOne({ role: "patient", nic: req.body.nic.toUpperCase(), dateOfBirth: new Date(req.body.dateOfBirth) });
  if (!user) {
    await writeAudit(req, { action: "patient.patient_id.resend_failed", entity: "User", flagged: true });
    return response(res, 200, "If the information matches, a verification code will be sent.", null);
  }
  const cooldown = settings.get("security.patientIdResendCooldownSeconds");
  if (user.otpLastSentAt && Date.now() - user.otpLastSentAt.getTime() < cooldown * 1000) {
    throw new AppError("Please wait before requesting another code", 429);
  }
  await sendOtp(user, "patient_id_recovery", req.body.channel || "email");
  await writeAudit(req, { action: "patient.patient_id.resend_requested", entity: "User", entityId: user._id });
  return response(res, 200, "If the information matches, a verification code will be sent.", null);
});

exports.recoverPatientId = asyncHandler(async (req, res) => {
  const user = await User.findOne({
    role: "patient",
    nic: req.body.nic.toUpperCase(),
    dateOfBirth: new Date(req.body.dateOfBirth),
  }).select("+otpHash");
  if (!user) throw new AppError("Invalid or expired verification code", 400);
  await checkOtp(user, req.body.otp, "patient_id_recovery", req);
  const bySms = req.body.channel === "sms" && smsEnabled() && Boolean(user.mobile);
  const sentTo = bySms ? user.mobile : user.email;
  if (bySms) runInBackground("patient-id-recovery-sms", () => sendSms(user.mobile, `Your MediLink Patient ID is ${user.patientId}`));
  else runInBackground("patient-id-recovery-email", () => sendEmail(user.email, "Your MediLink Patient ID", `Your Patient ID is ${user.patientId}`));
  await writeAudit(req, { action: "patient.patient_id.recovered", entity: "User", entityId: user._id });
  // The code proved the person controls a registered contact, so the ID can be shown on screen (P2c).
  return response(res, 200, "Patient ID sent to your verified contact", {
    sentTo: sentTo ? `***${sentTo.slice(-4)}` : null,
    patientId: user.patientId,
  });
});

const PROFILE_FIELDS = "name email mobile nic dateOfBirth patientId gender address city alternativeMobile emergencyContact preferences medicalNotes notificationPreferences isProfileComplete";

const profileOf = (user) => ({
  name: user.name,
  email: user.email,
  mobile: user.mobile,
  nic: user.nic,
  dateOfBirth: user.dateOfBirth,
  patientId: user.patientId,
  gender: user.gender,
  address: user.address,
  city: user.city,
  alternativeMobile: user.alternativeMobile,
  emergencyContact: user.emergencyContact,
  preferences: user.preferences,
  medicalNotes: user.medicalNotes,
  notificationPreferences: user.notificationPreferences,
  isProfileComplete: user.isProfileComplete,
});

exports.getPatientProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select(PROFILE_FIELDS);
  return response(res, 200, "Profile retrieved", profileOf(user));
});

/** Complete / update the patient profile (screen P3). Email and mobile change only via the contact OTP routes. */
exports.completePatientProfile = asyncHandler(async (req, res) => {
  const user = req.user;
  if (req.body.email !== undefined || req.body.mobile !== undefined) {
    throw new AppError("Use the contact OTP verification endpoints to change email or mobile", 422);
  }
  const before = profileOf(user);
  for (const key of ["name", "dateOfBirth", "gender", "address", "city", "alternativeMobile", "medicalNotes"]) {
    if (req.body[key] !== undefined) user[key] = req.body[key] === "" ? undefined : req.body[key];
  }
  if (req.body.emergencyContact) {
    user.emergencyContact = {
      name: req.body.emergencyContact.name || undefined,
      phone: req.body.emergencyContact.phone || undefined,
    };
  }
  if (req.body.preferences) {
    const { clinicId, language, consultationType, timeOfDay } = req.body.preferences;
    if (clinicId && !(await Clinic.exists({ _id: clinicId, isActive: true }))) {
      throw new AppError("Choose an active clinic", 422);
    }
    user.preferences = {
      clinicId: clinicId || undefined,
      language: language || undefined,
      consultationType: consultationType || undefined,
      timeOfDay: timeOfDay || undefined,
    };
  }
  if (req.body.notificationChannel) {
    // Preferred channel for reminders; in-app notifications always stay on.
    user.notificationPreferences = {
      inApp: true,
      email: req.body.notificationChannel !== "sms",
      sms: req.body.notificationChannel !== "email",
    };
  }
  // "Complete" once the required P3 details are present.
  user.isProfileComplete = Boolean(user.name && user.dateOfBirth && user.mobile);
  await user.save();
  await writeAudit(req, { action: "patient.profile.updated", entity: "User", entityId: user._id, before, after: profileOf(user) });
  return response(res, 200, "Profile updated", profileOf(user));
});

/**
 * "Resend ID" on the registration success screen (P2): send the Patient ID again to the
 * registered email and mobile. The answer never says whether the ID exists, and each ID can be
 * re-sent at most once per PATIENT_ID_RESEND_COOLDOWN_SECONDS.
 */
exports.resendIssuedPatientId = asyncHandler(async (req, res) => {
  const cooldown = settings.get("security.patientIdResendCooldownSeconds");
  const user = await User.findOne({ role: "patient", patientId: req.body.patientId, isActive: true });
  if (user) {
    const since = user.patientIdLastSentAt ? (Date.now() - user.patientIdLastSentAt.getTime()) / 1000 : Infinity;
    if (since < cooldown) {
      const retryAfterSec = Math.ceil(cooldown - since);
      throw new AppError("Please wait before asking for your Patient ID again", 429, "RESEND_COOLDOWN", { retryAfterSec });
    }
    user.patientIdLastSentAt = new Date();
    await user.save();
    const text = `Your MediLink Patient ID is ${user.patientId}`;
    if (user.email) runInBackground("patient-id-resend-email", () => sendEmail(user.email, "Your MediLink Patient ID", text));
    if (user.mobile) runInBackground("patient-id-resend-sms", () => sendSms(user.mobile, text));
    await writeAudit(req, { action: "patient.patient_id.resent", entity: "User", entityId: user._id });
  }
  return response(res, 200, "If the Patient ID exists, it has been sent to the registered contacts.", { retryAfterSec: cooldown });
});

exports.staffLogin = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email.toLowerCase(), role: { $in: [...staffRoles, "super_admin"] } })
    .select("+passwordHash +mfaSecret +backupCodeHashes");
  const valid = user?.passwordHash && await bcrypt.compare(req.body.password, user.passwordHash);
  if (!user || !valid || (user.lockUntil && user.lockUntil > new Date())) {
    await failedLogin(req, user);
    throw new AppError("Invalid credentials", 401);
  }
  // Only after a correct password, so the message never reveals which emails have accounts.
  if (!user.isActive) {
    await writeAudit(req, { action: "auth.login.inactive", entity: "User", entityId: user._id, flagged: true });
    throw new AppError("This account has been deactivated", 403, "ACCOUNT_INACTIVE");
  }
  // Maintenance mode: only super admins may sign in (checked after the password, like above).
  if (user.role !== "super_admin" && settings.get("maintenance.enabled")) throw maintenanceError();
  user.failedLoginAttempts = 0;
  user.lockUntil = undefined;
  await user.save();
  if (user.role === "super_admin") {
    const challenge = await challengeFor(user, user.mfaEnabled ? "mfa_challenge" : "mfa_setup", { rememberMe: req.body.rememberMe === true });
    if (!user.mfaEnabled) return response(res, 200, "MFA setup required", { setupToken: challenge, requiresMfaSetup: true });
    return response(res, 200, "MFA verification required", { challengeToken: challenge, requiresMfa: true });
  }
  if (staffRoles.includes(user.role)) {
    user.lastLoginAt = new Date();
    await user.save();
  }
  const tokens = await issueSession(user, req, { rememberMe: req.body.rememberMe === true });
  return response(res, 200, "Login successful", { ...tokens, user: safeUser(user) });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select("+passwordHash");
  if (!user.mustChangePassword) {
    if (!req.body.currentPassword) throw new AppError("Current password is required", 422);
    if (!(await bcrypt.compare(req.body.currentPassword, user.passwordHash))) {
      await failedLogin(req, user);
      throw new AppError("Current password is incorrect", 400);
    }
  }
  user.passwordHash = await bcrypt.hash(req.body.newPassword, 12);
  user.mustChangePassword = false;
  user.failedLoginAttempts = 0;
  user.lockUntil = undefined;
  user.sessionVersion += 1;
  await user.save();
  await LoginSession.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  await writeAudit(req, { action: "auth.password.changed", entity: "User", entityId: user._id });
  return response(res, 200, "Password changed. Sign in again.", null);
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email.toLowerCase(), role: { $in: staffRoles } }).select("+otpHash");
  if (user) {
    await sendOtp(user, "password_reset", "email");
    await writeAudit(req, { action: "auth.password.reset_requested", entity: "User", entityId: user._id });
  }
  return response(res, 200, "If the account exists, a verification code has been sent.", null);
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email.toLowerCase(), role: { $in: staffRoles } }).select("+otpHash +passwordHash");
  if (!user) throw new AppError("Invalid or expired verification code", 400);
  await checkOtp(user, req.body.otp, "password_reset", req);
  user.passwordHash = await bcrypt.hash(req.body.newPassword, 12);
  user.mustChangePassword = false;
  user.sessionVersion += 1;
  user.failedLoginAttempts = 0;
  user.lockUntil = undefined;
  await user.save();
  await LoginSession.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  await writeAudit(req, { action: "auth.password.reset", entity: "User", entityId: user._id, flagged: true });
  return response(res, 200, "Password reset successful", null);
});

exports.setupMfa = asyncHandler(async (req, res) => {
  const user = await challengeUser(req.body.setupToken, "mfa_setup");
  if (user.mfaEnabled) throw new AppError("MFA is already enabled", 409);
  const secret = speakeasy.generateSecret({ name: `MediLink (${user.email})` });
  user.mfaPendingSecret = secret.base32;
  await user.save();
  const qrCode = await QRCode.toDataURL(secret.otpauth_url);
  return response(res, 200, "Scan the QR code and verify MFA to activate it", { qrCode, manualEntryKey: secret.base32 });
});

exports.verifyMfaSetup = asyncHandler(async (req, res) => {
  const user = await challengeUser(req.body.setupToken, "mfa_setup");
  const verified = user?.mfaPendingSecret && speakeasy.totp.verify({
    secret: user.mfaPendingSecret,
    encoding: "base32",
    token: req.body.code,
    window: 1,
  });
  if (!verified) throw new AppError("Invalid MFA code", 400);
  await consumeMfaChallenge(user, req.body.setupToken);
  const backupCodes = Array.from({ length: 10 }, () => crypto.randomBytes(5).toString("hex"));
  user.mfaSecret = user.mfaPendingSecret;
  user.mfaPendingSecret = undefined;
  user.mfaChallengeId = undefined;
  user.mfaChallengeExpiresAt = undefined;
  user.backupCodeHashes = await Promise.all(backupCodes.map((code) => bcrypt.hash(code, 12)));
  user.mfaEnabled = true;
  await user.save();
  await writeAudit(req, { action: "auth.mfa.enabled", entity: "User", entityId: user._id, flagged: true });
  const tokens = await issueSession(user, req, { rememberMe: rememberMeFromChallenge(req.body.setupToken) });
  return response(res, 200, "MFA enabled. Store the backup codes securely.", { backupCodes, ...tokens, user: safeUser(user) });
});

exports.verifyMfaLogin = asyncHandler(async (req, res) => {
  const user = await challengeUser(req.body.challengeToken, "mfa_challenge");
  let valid = speakeasy.totp.verify({ secret: user.mfaSecret, encoding: "base32", token: req.body.code, window: 1 });
  if (!valid) {
    const index = await Promise.all(user.backupCodeHashes.map((hash) => bcrypt.compare(req.body.code, hash)))
      .then((matches) => matches.indexOf(true));
    if (index >= 0) {
      user.backupCodeHashes.splice(index, 1);
      valid = true;
    }
  }
  if (!valid) {
    await failedLogin(req, user, "SuperAdmin");
    throw new AppError("Invalid MFA code", 401);
  }
  await consumeMfaChallenge(user, req.body.challengeToken);
  user.lastLoginAt = new Date();
  user.failedLoginAttempts = 0;
  user.lockUntil = undefined;
  await user.save();
  await writeAudit(req, { action: "auth.mfa.login", entity: "User", entityId: user._id });
  const tokens = await issueSession(user, req, { rememberMe: rememberMeFromChallenge(req.body.challengeToken) });
  return response(res, 200, "Login successful", { ...tokens, user: safeUser(user) });
});

exports.regenerateBackupCodes = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select("+backupCodeHashes");
  if (user.role !== "super_admin" || !user.mfaEnabled) throw new AppError("MFA-enabled super admin only", 403);
  const codes = Array.from({ length: 10 }, () => crypto.randomBytes(5).toString("hex"));
  user.backupCodeHashes = await Promise.all(codes.map((code) => bcrypt.hash(code, 12)));
  await user.save();
  await writeAudit(req, { action: "auth.mfa.backup_codes.regenerated", entity: "User", entityId: user._id, flagged: true });
  return response(res, 200, "Backup codes regenerated", { backupCodes: codes });
});

exports.listSessions = asyncHandler(async (req, res) => {
  const sessions = await LoginSession.find({ userId: req.user._id, revokedAt: null, expiresAt: { $gt: new Date() } })
    .select("ip userAgent createdAt lastUsedAt expiresAt tokenId rememberMe")
    .sort({ lastUsedAt: -1 })
    .lean();
  return response(res, 200, "Active sessions", sessions.map(({ tokenId, _id, ...session }) => ({
    id: _id,
    ...session,
    current: tokenId === req.auth.sid,
  })));
});

/** Sign out one of your own sessions (screen S9 "active sessions"). */
exports.revokeSession = asyncHandler(async (req, res) => {
  const result = await LoginSession.updateOne(
    { _id: req.params.id, userId: req.user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
  if (!result.modifiedCount) throw new AppError("Session not found", 404, "SESSION_NOT_FOUND");
  await writeAudit(req, { action: "auth.session.revoked", entity: "LoginSession", entityId: req.params.id, flagged: true });
  return response(res, 200, "Session signed out", { current: false });
});

/** Staff and super admins update their own name and phone (A5 / S9 personal details). Email stays read-only. */
exports.updateOwnProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  const before = { name: user.name, mobile: user.mobile };
  if (req.body.name !== undefined) user.name = req.body.name;
  if (req.body.mobile !== undefined) user.mobile = req.body.mobile || undefined;
  if (user.mobile && await User.exists({ mobile: user.mobile, _id: { $ne: user._id } })) {
    throw new AppError("That phone number is already used by another account", 409, "MOBILE_IN_USE");
  }
  try {
    await user.save();
  } catch (error) {
    if (error.code === 11000) throw new AppError("That phone number is already used by another account", 409, "MOBILE_IN_USE");
    throw error;
  }

  let doctorProfile = null;
  if (user.role === "doctor") {
    const doctor = await Doctor.findOne({ userId: user._id, isActive: true });
    if (!doctor) throw new AppError("Doctor profile not found", 404);
    const doctorBefore = doctor.toObject();
    if (req.body.biography !== undefined) doctor.biography = req.body.biography || undefined;
    if (req.body.languages !== undefined) doctor.languages = [...new Set(req.body.languages.map((item) => item.trim()).filter(Boolean))];
    if (req.body.consultationTypes !== undefined) doctor.consultationTypes = req.body.consultationTypes;
    if (req.body.consultationDurationMinutes !== undefined) doctor.consultationDurationMinutes = req.body.consultationDurationMinutes;
    await doctor.save();
    doctorProfile = doctor.toObject();
    await writeAudit(req, { action: "doctor.profile.updated", entity: "Doctor", entityId: doctor._id, before: doctorBefore, after: doctorProfile, clinicId: doctor.clinicId });
  }

  if (req.body.notificationPreferences) {
    user.notificationPreferences = {
      email: req.body.notificationPreferences.email !== false,
      sms: req.body.notificationPreferences.sms !== false,
      inApp: req.body.notificationPreferences.inApp !== false,
    };
  }
  await user.save();
  await writeAudit(req, { action: "user.profile.updated", entity: "User", entityId: user._id, before, after: { name: user.name, mobile: user.mobile } });
  return response(res, 200, "Profile updated", { name: user.name, email: user.email, mobile: user.mobile, notificationPreferences: user.notificationPreferences, doctor: doctorProfile });
});

/** Account and security summary for the signed-in user (profile / security screens). */
exports.me = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select("+backupCodeHashes");
  // Clinic staff: the clinic they work at now (shown in the top bar).
  let clinic = null;
  if (staffRoles.includes(user.role)) {
    const membership = await ClinicStaff.findOne({ userId: user._id, role: user.role, isActive: true })
      .populate("clinicId", "name code isActive")
      .lean();
    if (membership?.clinicId) {
      clinic = { id: membership.clinicId._id, name: membership.clinicId.name, code: membership.clinicId.code, isActive: membership.clinicId.isActive };
    }
  }
  let doctor = null;
  if (user.role === "doctor") {
    const profile = await Doctor.findOne({ userId: user._id, isActive: true })
      .populate("specializations", "name")
      .populate("serviceIds", "name")
      .lean();
    if (profile) {
      doctor = {
        id: profile._id,
        specializations: (profile.specializations || []).map((item) => ({ id: item._id, name: item.name })),
        services: (profile.serviceIds || []).map((item) => ({ id: item._id, name: item.name })),
        consultationTypes: profile.consultationTypes?.length ? profile.consultationTypes : ["in_person"],
        consultationDurationMinutes: profile.consultationDurationMinutes || 30,
        qualifications: profile.qualifications || null,
        registrationNumber: profile.registrationNumber || null,
        experienceYears: profile.experienceYears ?? null,
        languages: profile.languages || [],
        biography: profile.biography || null,
      };
    }
  }
  return response(res, 200, "Current user", {
    id: user._id,
    name: user.name,
    email: user.email,
    mobile: user.mobile,
    role: user.role,
    patientId: user.role === "patient" ? user.patientId : undefined,
    mustChangePassword: user.mustChangePassword,
    isProfileComplete: user.isProfileComplete,
    notificationPreferences: user.notificationPreferences,
    lastLoginAt: user.lastLoginAt,
    avatarVersion: avatarVersion(user),
    mfaEnabled: user.mfaEnabled,
    backupCodesRemaining: user.role === "super_admin" ? (user.backupCodeHashes || []).length : undefined,
    clinic,
    doctor,
  });
});

exports.logout = asyncHandler(async (req, res) => {
  await LoginSession.updateOne({ userId: req.user._id, tokenId: req.auth.sid }, { $set: { revokedAt: new Date() } });
  return response(res, 200, "Logged out", null);
});

exports.refresh = asyncHandler(async (req, res) => {
  const { tokens, user } = await rotateSession(req.body.refreshToken, req);
  return response(res, 200, "Session refreshed", { ...tokens, user: safeUser(user) });
});

exports.logoutAll = asyncHandler(async (req, res) => {
  const before = { sessionVersion: req.user.sessionVersion };
  await LoginSession.updateMany({ userId: req.user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  await User.updateOne({ _id: req.user._id }, { $inc: { sessionVersion: 1 } });
  await writeAudit(req, { action: "auth.sessions.revoked", entity: "User", entityId: req.user._id, before, after: { sessionVersion: before.sessionVersion + 1 }, flagged: true });
  return response(res, 200, "All sessions revoked", null);
});

exports.patientContactOtp = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select("+otpHash");
  const channel = req.body.field === "email" ? "email" : "sms";
  const contact = channel === "email" ? req.body.value.trim().toLowerCase() : req.body.value.trim();
  user.pendingContact = contact;
  user.pendingContactField = req.body.field;
  await user.save();
  await sendOtp(user, `contact_${req.body.field}`, channel, channel === "email" ? contact.toLowerCase() : contact);
  return response(res, 200, "Verification code sent to the new contact", null);
});

exports.verifyPatientContact = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select("+otpHash");
  const field = req.body.field;
  await checkOtp(user, req.body.otp, `contact_${field}`, req);
  const contact = field === "email" ? req.body.value.trim().toLowerCase() : req.body.value.trim();
  if (user.pendingContactField !== field || user.pendingContact !== contact) {
    await writeAudit(req, { action: "auth.otp.failed", entity: "User", entityId: user._id, flagged: true });
    throw new AppError("Contact does not match the verified address", 400);
  }
  const before = { email: user.email, mobile: user.mobile };
  if (field === "email") user.email = contact;
  else user.mobile = contact;
  user.pendingContact = undefined;
  user.pendingContactField = undefined;
  await user.save();
  await writeAudit(req, { action: "patient.contact.updated", entity: "User", entityId: user._id, before, after: { email: user.email, mobile: user.mobile }, flagged: true });
  return response(res, 200, "Contact updated", safeUser(user));
});

exports.validators = {
  patientRegister: [
    body("name").trim().isLength({ min: 2, max: 120 }),
    body("email").isEmail().normalizeEmail(),
    body("nic").trim().isLength({ min: 5, max: 32 }),
    body("mobile").trim().matches(/^\+?[0-9\s()-]{7,20}$/),
    body("dateOfBirth").isISO8601().toDate().custom((value) => value <= new Date()).withMessage("Date of birth can't be in the future"),
    body("gender").optional({ values: "falsy" }).isIn(["female", "male", "other", "prefer_not_to_say"]),
  ],
  resendPatientId: [body("patientId").matches(/^\d{8}$/)],
  patientLogin: [body("patientId").matches(/^\d{8}$/), body("channel").optional().isIn(["email", "sms"])],
  otpVerify: [body("patientId").matches(/^\d{8}$/), body("otp").matches(/^\d{6}$/), body("rememberMe").optional().isBoolean().toBoolean()],
  recovery: [body("nic").trim().notEmpty(), body("dateOfBirth").isISO8601().toDate(), body("channel").isIn(["email", "sms"])],
  recoveryVerify: [body("nic").trim().notEmpty(), body("dateOfBirth").isISO8601().toDate(), body("channel").isIn(["email", "sms"]), body("otp").matches(/^\d{6}$/)],
  patientContact: [
    body("field").isIn(["email", "mobile"]),
    body("value").if(body("field").equals("email")).isEmail(),
    body("value").if(body("field").equals("mobile")).matches(/^\+?[0-9\s()-]{7,20}$/),
  ],
  patientContactVerify: [
    body("field").isIn(["email", "mobile"]),
    body("value").if(body("field").equals("email")).isEmail().normalizeEmail(),
    body("value").if(body("field").equals("mobile")).matches(/^\+?[0-9\s()-]{7,20}$/),
    body("otp").matches(/^\d{6}$/),
  ],
  profile: [
    body("name").optional().trim().isLength({ min: 2, max: 120 }),
    body("email").not().exists(),
    body("mobile").not().exists(),
    body("dateOfBirth").optional().isISO8601().toDate().custom((value) => value <= new Date()).withMessage("Date of birth can't be in the future"),
    body("gender").optional({ values: "falsy" }).isIn(["female", "male", "other", "prefer_not_to_say"]),
    body("address").optional().isString().trim().isLength({ max: 300 }),
    body("city").optional().isString().trim().isLength({ max: 100 }),
    body("alternativeMobile").optional({ values: "falsy" }).trim().matches(/^\+?[0-9\s()-]{7,20}$/),
    body("emergencyContact.name").optional({ values: "falsy" }).isString().trim().isLength({ max: 120 }),
    body("emergencyContact.phone").optional({ values: "falsy" }).trim().matches(/^\+?[0-9\s()-]{7,20}$/),
    body("preferences.clinicId").optional({ values: "falsy" }).isMongoId(),
    body("preferences.language").optional({ values: "falsy" }).isIn(["english", "sinhala", "tamil"]),
    body("preferences.consultationType").optional({ values: "falsy" }).isIn(["in_person", "online"]),
    body("preferences.timeOfDay").optional({ values: "falsy" }).isIn(["morning", "afternoon", "evening", "any"]),
    body("notificationChannel").optional({ values: "falsy" }).isIn(["email", "sms", "both"]),
    body("medicalNotes").optional().isString().trim().isLength({ max: 2000 }),
  ],
  staffLogin: [body("email").isEmail().normalizeEmail(), body("password").isString().notEmpty(), body("rememberMe").optional().isBoolean().toBoolean()],
  refresh: [body("refreshToken").isString().notEmpty()],
  ownProfile: [
    body("name").optional().trim().isLength({ min: 2, max: 120 }),
    body("mobile").optional({ values: "falsy" }).trim().matches(/^\+?[0-9\s()-]{7,20}$/),
    body("biography").optional({ values: "null" }).isString().trim().isLength({ max: 2000 }),
    body("languages").optional().isArray({ max: 10 }),
    body("languages.*").optional().isString().trim().isLength({ min: 1, max: 40 }),
    body("consultationTypes").optional().isArray({ min: 1, max: 2 }),
    body("consultationTypes.*").optional().isIn(["in_person", "online"]),
    body("consultationDurationMinutes").optional().isInt({ min: 5, max: 240 }).toInt(),
    body("notificationPreferences").optional().isObject(),
    body("notificationPreferences.email").optional().isBoolean().toBoolean(),
    body("notificationPreferences.sms").optional().isBoolean().toBoolean(),
    body("notificationPreferences.inApp").optional().isBoolean().toBoolean(),
    body("email").not().exists().withMessage("Email can't be changed here"),
    body("role").not().exists(),
  ],
  password: [
    body("currentPassword").optional().isString().notEmpty(),
    body("newPassword").isStrongPassword({ minLength: 8 }),
    body("newPasswordConfirmation").custom((value, { req }) => value === req.body.newPassword),
  ],
  resetPassword: [
    body("email").isEmail().normalizeEmail(),
    body("otp").matches(/^\d{6}$/),
    body("newPassword").isStrongPassword({ minLength: 8 }),
    body("newPasswordConfirmation").custom((value, { req }) => value === req.body.newPassword),
  ],
  mfaSetup: [body("setupToken").isString().notEmpty(), body("code").matches(/^\d{6}$/)],
  mfaLogin: [body("challengeToken").isString().notEmpty(), body("code").matches(/^\d{6}$|^[a-f0-9]{10}$/i)],
};

// Shared with the reception desk (RC-3): code to a new contact, and checking it.
exports.sendOtp = sendOtp;
exports.checkOtp = checkOtp;
exports.safeUser = safeUser;
