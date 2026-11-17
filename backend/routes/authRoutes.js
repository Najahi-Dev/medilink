const express = require("express");
const limits = require("../middleware/rateLimits");
const auth = require("../controllers/authController");
const { authenticate, authorize, requirePasswordChanged } = require("../middleware/auth");
const validate = require("../middleware/validate");
const response = require("../utils/response");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();
// Per-IP ceiling on every public auth route, plus per-account limits where an identifier is sent.
const authLimiter = limits.authIp;

router.post("/patients/register", authLimiter, auth.validators.patientRegister, validate, auth.patientRegister);
router.post("/patients/login", authLimiter, limits.patientCodeSend, auth.validators.patientLogin, validate, auth.patientLogin);
router.post("/patients/verify-otp", authLimiter, limits.patientCodeVerify, auth.validators.otpVerify, validate, auth.patientVerifyOtp);
router.post("/patients/recover-id", authLimiter, limits.recovery, auth.validators.recovery, validate, auth.resendPatientId);
router.post("/patients/recover-id/verify", authLimiter, limits.recovery, auth.validators.recoveryVerify, validate, auth.recoverPatientId);
router.post("/staff/login", authLimiter, limits.staffLogin, auth.validators.staffLogin, validate, auth.staffLogin);
router.post("/staff/forgot-password", authLimiter, limits.staffResetSend, auth.validators.staffLogin.slice(0, 1), validate, auth.forgotPassword);
router.post("/staff/reset-password", authLimiter, limits.staffLogin, auth.validators.resetPassword, validate, auth.resetPassword);

router.post("/staff/change-password", authenticate, authorize("doctor", "receptionist", "clinic_admin", "super_admin"), auth.validators.password, validate, auth.changePassword);
router.post("/super-admin/mfa/login", authLimiter, auth.validators.mfaLogin, validate, auth.verifyMfaLogin);
router.post("/super-admin/mfa/setup", authLimiter, auth.validators.mfaSetup[0], validate, auth.setupMfa);
router.post("/super-admin/mfa/verify-setup", authLimiter, auth.validators.mfaSetup, validate, auth.verifyMfaSetup);
router.post("/super-admin/mfa/backup-codes", authenticate, requirePasswordChanged, authorize("super_admin"), auth.regenerateBackupCodes);
router.post("/refresh", limits.refresh, auth.validators.refresh, validate, auth.refresh);
router.post("/logout", authenticate, requirePasswordChanged, auth.logout);
router.get("/sessions", authenticate, requirePasswordChanged, auth.listSessions);
router.post("/logout-all", authenticate, requirePasswordChanged, auth.logoutAll);
router.post("/patients/contact/otp", authLimiter, authenticate, authorize("patient"), auth.validators.patientContact, validate, auth.patientContactOtp);
router.post("/patients/contact/verify", authLimiter, authenticate, authorize("patient"), auth.validators.patientContactVerify, validate, auth.verifyPatientContact);
router.patch("/patients/profile", authenticate, authorize("patient"), auth.validators.profile, validate, auth.completePatientProfile);
router.get("/me", authenticate, requirePasswordChanged, asyncHandler(async (req, res) => {
  const user = {
    id: req.user._id,
    name: req.user.name,
    email: req.user.email,
    mobile: req.user.mobile,
    role: req.user.role,
    patientId: req.user.role === "patient" ? req.user.patientId : undefined,
    mustChangePassword: req.user.mustChangePassword,
    isProfileComplete: req.user.isProfileComplete,
    notificationPreferences: req.user.notificationPreferences,
  };
  return response(res, 200, "Current user", user);
}));

module.exports = router;
