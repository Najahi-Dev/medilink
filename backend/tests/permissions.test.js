// Editable role permissions (S5): grid, save rules (locked / ineligible / unknown), and enforcement.
const assert = require("node:assert/strict");
const { after, before, beforeEach, test } = require("node:test");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

process.env.JWT_ACCESS_SECRET = "test-only-jwt-secret-with-at-least-32-characters";
process.env.JWT_REFRESH_SECRET = "test-only-refresh-secret-with-at-least-32-characters";

const auditService = require("../services/auditService");
auditService.writeAudit = async () => {};
const permissions = require("../controllers/permissionController");
const permissionService = require("../services/permissionService");
const { permit } = require("../middleware/permissions");

let replicaSet;
const superAdmin = { _id: new mongoose.Types.ObjectId(), role: "super_admin" };
const req = (extra = {}) => ({ ip: "203.0.113.4", get: () => "permissions-test", body: {}, params: {}, query: {}, user: superAdmin, ...extra });
const invoke = async (handler, request) => {
  let error;
  let nextCalled = false;
  const res = {
    statusCode: undefined,
    body: undefined,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  await handler(request, res, (nextError) => { error = nextError; nextCalled = !nextError; });
  return { res, error, nextCalled };
};
const cell = (matrix, key, role) => matrix.find((p) => p.key === key).roles[role];

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ binary: { version: "8.2.6" }, replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_permissions" });
});
beforeEach(async () => {
  await mongoose.connection.dropDatabase();
  permissionService.clearCache();
});
after(async () => {
  await mongoose.disconnect();
  await replicaSet.stop();
});

test("the grid starts from the defaults, with the super admin column locked", async () => {
  const { res } = await invoke(permissions.getMatrix, req());
  const matrix = res.body.data.permissions;
  assert.deepEqual(cell(matrix, "clinics.manage", "super_admin"), { allowed: true, editable: false });
  assert.deepEqual(cell(matrix, "clinics.manage", "patient"), { allowed: false, editable: false });
  assert.deepEqual(cell(matrix, "reports.reception", "receptionist"), { allowed: true, editable: true });
});

test("switching a permission off is enforced by permit(), and switching it back on restores it", async () => {
  const reception = { _id: new mongoose.Types.ObjectId(), role: "receptionist" };
  const guard = permit("reports.reception");
  assert.equal((await invoke(guard, req({ user: reception }))).nextCalled, true);

  const off = await invoke(permissions.updateMatrix, req({ body: { changes: [{ role: "receptionist", key: "reports.reception", allowed: false }] } }));
  assert.equal(off.error, undefined);
  assert.equal(cell(off.res.body.data.permissions, "reports.reception", "receptionist").allowed, false);
  const denied = await invoke(guard, req({ user: reception }));
  assert.equal(denied.error?.statusCode, 403);
  assert.equal(denied.error?.code, "PERMISSION_DENIED");
  assert.equal((await invoke(guard, req({ user: { role: "clinic_admin" } }))).nextCalled, true, "other roles keep it");

  await invoke(permissions.updateMatrix, req({ body: { changes: [{ role: "receptionist", key: "reports.reception", allowed: true }] } }));
  assert.equal((await invoke(guard, req({ user: reception }))).nextCalled, true);
});

test("locked, ineligible and unknown changes are refused and nothing is saved", async () => {
  const locked = await invoke(permissions.updateMatrix, req({ body: { changes: [{ role: "super_admin", key: "clinics.manage", allowed: false }] } }));
  assert.equal(locked.error?.code, "PERMISSION_LOCKED");
  const ineligible = await invoke(permissions.updateMatrix, req({
    body: { changes: [{ role: "doctor", key: "appointments.cancel", allowed: false }, { role: "patient", key: "clinics.manage", allowed: true }] },
  }));
  assert.equal(ineligible.error?.code, "PERMISSION_NOT_ALLOWED");
  assert.equal(await permissionService.hasPermission("doctor", "appointments.cancel"), true, "the valid change in a refused batch is not applied");
  const unknown = await invoke(permissions.updateMatrix, req({ body: { changes: [{ role: "doctor", key: "launch.rockets", allowed: true }] } }));
  assert.equal(unknown.error?.code, "UNKNOWN_PERMISSION");
});

test("super admins always pass, and roles outside a permission never do", async () => {
  assert.equal(await permissionService.hasPermission("super_admin", "users.manage"), true);
  assert.equal(await permissionService.hasPermission("patient", "users.manage"), false);
  assert.equal(await permissionService.hasPermission("doctor", "nope"), false);
});
