// Role permissions (screen S5): defaults from config/permissions.js minus what a super admin has
// switched off (RolePermission documents). Cached in memory so route guards don't query the
// database on every request; any change clears the cache. With several API instances, a change
// reaches the others within CACHE_MS.
const { RolePermission } = require("../models");
const { PERMISSIONS, ROLES, LOCKED_ROLES, BY_KEY } = require("../config/permissions");

const CACHE_MS = 30_000;
let cache = null;

async function revokedByRole() {
  if (cache && cache.expires > Date.now()) return cache.value;
  const docs = await RolePermission.find().select("role revoked").lean();
  const value = new Map(docs.map((doc) => [doc.role, new Set(doc.revoked || [])]));
  cache = { value, expires: Date.now() + CACHE_MS };
  return value;
}

const clearCache = () => {
  cache = null;
};

/** Does `role` currently have permission `key`? Unknown keys and roles are always refused. */
async function hasPermission(role, key) {
  const permission = BY_KEY.get(key);
  if (!permission || !permission.roles.includes(role)) return false;
  if (LOCKED_ROLES.includes(role)) return true;
  return !(await revokedByRole()).get(role)?.has(key);
}

/** Every permission with each role's state, for the S5 grid. */
async function matrix() {
  const revoked = await revokedByRole();
  return PERMISSIONS.map((permission) => ({
    key: permission.key,
    area: permission.area,
    label: permission.label,
    roles: Object.fromEntries(
      ROLES.map((role) => {
        const eligible = permission.roles.includes(role);
        return [role, {
          allowed: eligible && (LOCKED_ROLES.includes(role) || !revoked.get(role)?.has(permission.key)),
          editable: eligible && !LOCKED_ROLES.includes(role),
        }];
      }),
    ),
  }));
}

module.exports = { hasPermission, matrix, clearCache, revokedByRole };
