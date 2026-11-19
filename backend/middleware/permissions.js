const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const { hasPermission } = require("../services/permissionService");
const { writeAudit } = require("../services/auditService");

/**
 * Route guard for an editable permission (config/permissions.js). Use it after `authenticate` and
 * next to the route's `authorize(...)`: authorize stays the hard ceiling of roles the code can
 * serve, and permit() applies what a super admin has switched off.
 */
const permit = (key) =>
  asyncHandler(async (req, _res, next) => {
    if (!req.user) throw new AppError("Authentication required", 401, "AUTH_REQUIRED");
    if (!(await hasPermission(req.user.role, key))) {
      await writeAudit(req, { action: "auth.permission.denied", entity: "Permission", entityId: key, flagged: true });
      throw new AppError("Your role isn't allowed to do this. Ask a MediLink super admin if you need it.", 403, "PERMISSION_DENIED");
    }
    next();
  });

module.exports = { permit };
