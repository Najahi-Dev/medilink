const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const app = require("../app");

let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test("health endpoint returns the standard success envelope", async () => {
  const response = await fetch(`${baseUrl}/api/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    success: true,
    message: "MediLink Backend API is running",
    data: { status: "ok" },
  });
});

test("unknown routes return the standard error envelope", async () => {
  const response = await fetch(`${baseUrl}/api/v1/not-a-route`);
  assert.equal(response.status, 404);
  const payload = await response.json();
  assert.equal(payload.success, false);
  assert.match(payload.message, /Route not found/);
  assert.equal(payload.data, null);
});

test("malformed JSON receives a client error", async () => {
  const response = await fetch(`${baseUrl}/api/v1/auth/patients/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{invalid",
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    success: false,
    message: "Malformed JSON request body",
    data: null,
  });
});

test("Postman collection is valid JSON and includes the route catalog", () => {
  const collection = require("../postman/MediaLink.postman_collection.json");
  assert.equal(collection.info.schema, "https://schema.getpostman.com/json/collection/v2.1.0/collection.json");
  const requestCount = collection.item.reduce((count, folder) => count + folder.item.length, 0);
  assert.equal(requestCount, 115);
});
