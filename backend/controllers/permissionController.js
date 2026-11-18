const { body } = require("express-validator");
const { RolePermission } = require("../models");
const { BY_KEY, LOCKED_ROLES } = require("../config/permissions");
const permissionService = require("../services/permissionService");
const { writeAudit } = require("../services/auditService");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");

/** GET /roles/permissions: the S5 grid with each role's state and whether it can be changed. */
exports.getMatrix = asyncHandler(async (_req, res) => {
  return response(res, 200, "Permissions retrieved", { permissions: await permissionService.matrix() });
});

/**
 * PATCH /roles/permissions: switch permissions on or off for roles, all or nothing.
 * Body: { changes: [{ role, key, allowed }] }. Locked (super admin) and ineligible cells are refused.
 */
exports.updateMatrix = asyncHandler(async (req, res) => {
  const changes = req.body.changes;
  for (const change of changes) {
    const permission = BY_KEY.get(change.key);
    if (!permission) throw new AppError(`Unknown permission: ${change.key}`, 422, "UNKNOWN_PERMISSION");
    if (LOCKED_ROLES.includes(change.role)) throw new AppError("Super admin permissions can't be changed", 422, "PERMISSION_LOCKED");
    if (!permission.roles.includes(change.role)) {
      throw new AppError(`"${permission.label}" can't be given to this role`, 422, "PERMISSION_NOT_ALLOWED");
    }
  }

  permissionService.clearCache(); // read the saved state fresh, not a cached copy
  const before = Object.fromEntries([...(await permissionService.revokedByRole())].map(([role, set]) => [role, [...set].sort()]));
  const byRole = new Map();
  for (const change of changes) {
    if (!byRole.has(change.role)) byRole.set(change.role, new Set(before[change.role] || []));
    const set = byRole.get(change.role);
    if (change.allowed) set.delete(change.key);
    else set.add(change.key);
  }
  for (const [role, revoked] of byRole) {
    await RolePermission.findOneAndUpdate(
      { role },
      { $set: { revoked: [...revoked].sort(), updatedBy: req.user._id } },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    );
  }
  permissionService.clearCache();
  const after = Object.fromEntries([...(await permissionService.revokedByRole())].map(([role, set]) => [role, [...set].sort()]));
  await writeAudit(req, { action: "roles.permissions.updated", entity: "RolePermission", before, after: { ...after, changes }, flagged: true });
  return response(res, 200, "Permissions saved", { permissions: await permissionService.matrix() });
});

exports.validators = {
  update: [
    body("changes").isArray({ min: 1, max: 200 }),
    body("changes.*.role").isIn(["super_admin", "clinic_admin", "doctor", "receptionist", "patient"]),
    body("changes.*.key").isString().isLength({ min: 1, max: 64 }),
    body("changes.*.allowed").isBoolean().toBoolean(),
  ],
};
