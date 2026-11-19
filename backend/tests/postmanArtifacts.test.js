const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");

const backendRoot = path.join(__dirname, "..");
const collection = require("../postman/MediLink_API_Collection.postman_collection.json");
const environment = require("../postman/MediLink_Local.postman_environment.json");
const routeFiles = [
  ["authRoutes.js", "/auth"],
  ["masterRoutes.js", ""],
  ["appointmentRoutes.js", ""],
  ["workflowRoutes.js", ""],
  ["patientRoutes.js", ""],
];

const normalizePath = (value) => value
  .replace(/\{\{[^}]+\}\}/g, ":param")
  .replace(/:([A-Za-z0-9_]+)/g, ":param")
  .replace(/\/+$/, "") || "/";

const flattenRequests = (items, folder = "") => (items || []).flatMap((item) => {
  const currentFolder = folder ? `${folder}/${item.name}` : item.name;
  return item.item
    ? flattenRequests(item.item, currentFolder)
    : item.request
      ? [{ ...item, folder, request: item.request }]
      : [];
});

test("Postman environment uses the v2.1 shape and contains no configured credentials", () => {
  assert.equal(environment._postman_variable_scope, "environment");
  assert.equal(environment.values.find(({ key }) => key === "baseUrl")?.value, "http://localhost:5000/api/v1");
  for (const { key, value } of environment.values) {
    if (/password|token|otp|mfa|backupcode/i.test(key)) assert.equal(value, "");
  }
});

test("Postman collection covers each mounted backend endpoint with assertions", () => {
  const requests = flattenRequests(collection.item);
  const actual = new Set([`GET ${normalizePath("/api/health")}`]);

  for (const [file, prefix] of routeFiles) {
    const source = fs.readFileSync(path.join(backendRoot, "routes", file), "utf8");
    const routePattern = /router\.(get|post|put|patch|delete)\(\s*["']([^"']+)["']/gi;
    for (const match of source.matchAll(routePattern)) {
      actual.add(`${match[1].toUpperCase()} ${normalizePath(`/api/v1${prefix}${match[2]}`)}`);
    }
  }

  const included = new Set();
  for (const item of requests) {
    const url = typeof item.request.url === "string" ? item.request.url : item.request.url.raw;
    const resolved = url
      .replace("{{baseUrl}}", "http://localhost:5000/api/v1")
      .replace("{{healthUrl}}", "http://localhost:5000/api/health")
      .replace(/\{\{[^}]+\}\}/g, "test-id");
    const pathname = decodeURIComponent(new URL(resolved).pathname).replace(/test-id/g, ":param");
    const key = `${item.request.method.toUpperCase()} ${normalizePath(pathname)}`;
    if (actual.has(key)) included.add(key);
    assert.ok(
      (item.event || []).some((event) => event.listen === "test" && event.script.exec.some((line) => line.includes("pm.test("))),
      `${item.name} should have a Postman assertion`,
    );
  }

  assert.equal(actual.size, 194);
  assert.deepEqual([...actual].filter((route) => !included.has(route)), []);
});

test("Postman requests do not embed credentials or persist MFA backup codes", () => {
  const requests = flattenRequests(collection.item);
  for (const item of requests) {
    const bearer = item.request.auth?.bearer?.find(({ key }) => key === "token")?.value;
    if (bearer) assert.match(bearer, /^\{\{[^}]+\}\}$/);
    const scripts = (item.event || []).flatMap((event) => event.script?.exec || []);
    const script = scripts.join("\n");
    assert.equal(
      scripts.some((line) => line.includes("environment.set('backupCode'")),
      false,
      `${item.name} must not store MFA backup codes`,
    );
    if (item.name.startsWith("NEGATIVE")) {
      assert.match(script, /Error response envelope/);
    } else {
      assert.match(script, /JSON success envelope/);
    }
  }
  for (const role of ["Patient", "Doctor", "Reception Staff", "Clinic Admin", "Super Admin"]) {
    assert.ok(collection.item.some((folder) => folder.name === role), `${role} folder should exist`);
  }
});
