const express = require("express");
const rateLimit = require("express-rate-limit");
const auth = require("../controllers/authController");
const { authenticate, authorize, requirePasswordChanged } = require("../middleware/auth");
const validate = require("../middleware/validate");
const response = require("../utils/response");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many authentication attempts", data: null },
});

router.post("/patients/register", authLimiter, auth.validators.patientRegister, validate, auth.patientRegister);
router.post("/patients/login", authLimiter, auth.validators.patientLogin, validate, auth.patientLogin);
router.post("/patients/verify-otp", authLimiter, auth.validators.otpVerify, validate, auth.patientVerifyOtp);
router.post("/patients/recover-id", authLimiter, auth.validators.recovery, validate, auth.resendPatientId);
router.post("/patients/recover-id/verify", authLimiter, auth.validators.recoveryVerify, validate, auth.recoverPatientId);
router.post("/staff/login", authLimiter, auth.validators.staffLogin, validate, auth.staffLogin);
router.post("/staff/forgot-password", authLimiter, auth.validators.staffLogin.slice(0, 1), validate, auth.forgotPassword);
router.post("/staff/reset-password", authLimiter, auth.validators.resetPassword, validate, auth.resetPassword);

router.post("/staff/change-password", authenticate, authorize("doctor", "receptionist", "clinic_admin", "super_admin"), auth.validators.password, validate, auth.changePassword);
router.post("/super-admin/mfa/login", authLimiter, auth.validators.mfaLogin, validate, auth.verifyMfaLogin);
router.post("/super-admin/mfa/setup", authLimiter, auth.validators.mfaSetup[0], validate, auth.setupMfa);
router.post("/super-admin/mfa/verify-setup", authLimiter, auth.validators.mfaSetup, validate, auth.verifyMfaSetup);
router.post("/super-admin/mfa/backup-codes", authenticate, requirePasswordChanged, authorize("super_admin"), auth.regenerateBackupCodes);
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
