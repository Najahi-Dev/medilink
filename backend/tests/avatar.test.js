// Profile photos: upload (type and size checked), read back by the owner only, remove.
const assert = require("node:assert/strict");
const { after, afterEach, before, test } = require("node:test");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

const models = require("../models");
const auditService = require("../services/auditService");
auditService.writeAudit = async () => {};
const avatar = require("../controllers/avatarController");

let replicaSet;
const invoke = async (handler, req) => {
  let error;
  const res = {
    statusCode: undefined, body: undefined, headers: {},
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; },
    send(b) { this.body = b; return this; },
    set(h) { Object.assign(this.headers, h); return this; },
  };
  await handler({ ip: "127.0.0.1", get: () => "test", headers: {}, params: {}, query: {}, body: {}, ...req }, res, (e) => { error = e; });
  return { res, error };
};

// A real 1 x 1 PNG.
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ binary: { version: "8.2.6" }, replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_avatar" });
});
afterEach(() => mongoose.connection.dropDatabase());
after(async () => {
  await mongoose.disconnect();
  await replicaSet.stop();
});

const makeUser = (email) => models.User.create({ role: "receptionist", name: "Test Person", email });

test("upload, read back, replace and remove a profile photo", async () => {
  const user = await makeUser("photo@medilink.test");
  const up = await invoke(avatar.upload, { user, body: { image: `data:image/png;base64,${PNG}` } });
  assert.equal(up.error, undefined);
  assert.match(up.res.body.data.avatarVersion, /^[0-9a-z]+$/);
  assert.ok((await models.User.findById(user._id)).avatarUpdatedAt);

  const got = await invoke(avatar.get, { user });
  assert.equal(got.error, undefined);
  assert.equal(got.res.headers["Content-Type"], "image/png");
  assert.ok(Buffer.from(PNG, "base64").equals(got.res.body));

  // Another user has no photo of their own and can't read this one.
  const other = await makeUser("other@medilink.test");
  assert.equal((await invoke(avatar.get, { user: other })).error.statusCode, 404);

  await invoke(avatar.upload, { user, body: { image: `data:image/png;base64,${PNG}` } });
  assert.equal(await models.Avatar.countDocuments({ userId: user._id }), 1);

  const removed = await invoke(avatar.remove, { user });
  assert.equal(removed.res.body.data.avatarVersion, null);
  assert.equal(await models.Avatar.countDocuments(), 0);
  assert.equal((await models.User.findById(user._id)).avatarUpdatedAt, undefined);
});

test("rejects files that aren't really images, and oversized ones", async () => {
  const user = await makeUser("bad@medilink.test");
  const fake = Buffer.from("<script>alert(1)</script> not a png").toString("base64");
  assert.equal((await invoke(avatar.upload, { user, body: { image: `data:image/png;base64,${fake}` } })).error.code, "AVATAR_TYPE");
  assert.equal((await invoke(avatar.upload, { user, body: { image: `data:image/gif;base64,${PNG}` } })).error.code, "AVATAR_TYPE");
  const big = Buffer.concat([Buffer.from(PNG, "base64"), Buffer.alloc(310 * 1024)]).toString("base64");
  assert.equal((await invoke(avatar.upload, { user, body: { image: `data:image/png;base64,${big}` } })).error.code, "AVATAR_TOO_LARGE");
  assert.equal(await models.Avatar.countDocuments(), 0);
});
