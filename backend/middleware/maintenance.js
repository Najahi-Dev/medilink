// Maintenance mode (S8 "Maintenance" tab). While it is on, only super admins can use the API.
// Everyone else gets 503 MAINTENANCE with the message the super admin wrote. Still open: staff
// sign-in and the super admin MFA steps (staffLogin itself refuses non-super-admins), token refresh,
// sign-out, the public settings, and payment gateway callbacks (money must still be recorded).
const jwt = require("jsonwebtoken");
const AppError = require("../utils/AppError");
const settings = require("../services/settingsService");

const OPEN = [
  /^\/auth\/staff\/login$/,
  /^\/auth\/super-admin\/mfa\/(login|setup|verify-setup)$/,
  /^\/auth\/refresh$/,
  /^\/auth\/logout$/,
  /^\/settings\/public$/,
  /^\/payments\/payhere\/notify$/,
  /^\/payments\/gateway\/callback$/,
];

const isSuperAdmin = (req) => {
  const token = req.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return false;
  try {
    const claims = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    // `authenticate` still checks the session; this only decides whether to let the request through.
    return claims.typ === "access" && claims.role === "super_admin";
  } catch {
    return false;
  }
};

const maintenanceError = () => new AppError(settings.get("maintenance.message"), 503, "MAINTENANCE");

const maintenance = async (req, _res, next) => {
  await settings.refresh();
  if (!settings.get("maintenance.enabled")) return next();
  if (OPEN.some((pattern) => pattern.test(req.path)) || isSuperAdmin(req)) return next();
  return next(maintenanceError());
};

module.exports = { maintenance, maintenanceError };
