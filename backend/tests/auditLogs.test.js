// Audit logs (S7): filters in clinic time, result, role, search by account, names, CSV export.
const assert = require("node:assert/strict");
const { after, before, beforeEach, test } = require("node:test");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

process.env.APP_TIMEZONE = "Asia/Colombo";
const models = require("../models");
const audit = require("../controllers/auditController");

let replicaSet;
const req = (query = {}) => ({ query, user: { role: "super_admin" } });
const invoke = async (handler, request) => {
  let error;
  const res = {
    statusCode: undefined, body: undefined, headers: {},
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    send(body) { this.body = body; return this; },
    setHeader(name, value) { this.headers[name] = value; },
  };
  await handler(request, res, (nextError) => { error = nextError; });
  return { res, error };
};

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ binary: { version: "8.2.6" }, replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_audit" });
});
beforeEach(() => mongoose.connection.dropDatabase());
after(async () => {
  await mongoose.disconnect();
  await replicaSet.stop();
});

async function seed() {
  const [admin, reception] = await models.User.create([
    { name: "Asha Admin", email: "asha@example.test", role: "super_admin" },
    { name: "Ravi Reception", email: "ravi@example.test", role: "receptionist" },
  ]);
  await models.AuditLog.create([
    // 02:00 UTC = 07:30 in Colombo: inside working hours.
    { actorId: admin._id, actorRole: "super_admin", action: "clinic.created", entity: "Clinic", entityId: "c1", createdAt: new Date("2026-11-10T02:00:00Z"), after: { name: "=HYPERLINK(\"x\")" } },
    // 15:00 UTC = 20:30 in Colombo: out of hours.
    { actorRole: "anonymous", action: "auth.login.failed", entity: "User", entityId: String(reception._id), flagged: true, ip: "198.51.100.7", createdAt: new Date("2026-11-10T15:00:00Z") },
    // 19:00 UTC on the 10th = 00:30 on the 11th in Colombo.
    { actorId: reception._id, actorRole: "receptionist", action: "patient.registered", entity: "User", createdAt: new Date("2026-11-10T19:00:00Z") },
  ]);
  return { admin, reception };
}

test("list names the actor and the account, and marks result and out-of-hours in clinic time", async () => {
  await seed();
  const { res, error } = await invoke(audit.list, req());
  assert.equal(error, undefined);
  const items = res.body.data.items;
  const created = items.find((i) => i.action === "clinic.created");
  assert.equal(created.actor.name, "Asha Admin");
  assert.equal(created.offHours, false, "07:30 local is working time even though it is 02:00 UTC");
  const failed = items.find((i) => i.action === "auth.login.failed");
  assert.equal(failed.result, "failure");
  assert.equal(failed.offHours, true);
  assert.equal(failed.subject.name, "Ravi Reception");
  assert.equal(failed.actor, null);
  assert.deepEqual(res.body.data.filters.areas, ["auth", "clinic", "patient"]);
});

test("filters: result, role, area, out of hours, local date range and search", async () => {
  await seed();
  const names = async (query) => (await invoke(audit.list, req(query))).res.body.data.items.map((i) => i.action).sort();
  assert.deepEqual(await names({ result: "failure" }), ["auth.login.failed"]);
  assert.deepEqual(await names({ result: "success" }), ["clinic.created", "patient.registered"]);
  assert.deepEqual(await names({ role: "receptionist" }), ["patient.registered"]);
  assert.deepEqual(await names({ area: "clinic" }), ["clinic.created"]);
  assert.deepEqual(await names({ offHours: "true" }), ["auth.login.failed", "patient.registered"]);
  assert.deepEqual(await names({ startDate: "2026-11-10", endDate: "2026-11-10" }), ["auth.login.failed", "clinic.created"], "the 00:30 event belongs to the 11th locally");
  assert.deepEqual(await names({ search: "ravi" }), ["auth.login.failed", "patient.registered"], "finds events by and about the account");
  assert.deepEqual(await names({ search: "198.51.100" }), ["auth.login.failed"]);
});

test("CSV export uses local time, readable columns and neutralises formulas", async () => {
  await seed();
  const { res } = await invoke(audit.exportCsv, req({ area: "clinic" }));
  const [header, row] = res.body.split("\r\n");
  assert.match(header, /^"Time \(Asia\/Colombo\)","Action","Result","Actor"/);
  assert.match(row, /^"2026-11-10 07:30:00","clinic.created","success","Asha Admin"/);
  assert.match(row, /"'?\{""name"":""=HYPERLINK/, "JSON cells start with { so they are safe");
  assert.equal(res.body.split("\r\n").length, 2);
});
