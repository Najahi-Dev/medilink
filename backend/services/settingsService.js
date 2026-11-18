// System settings (S8): database value → environment → default. Reads are synchronous from an
// in-memory snapshot so hot paths (sign-in, PayHere signature checks) stay cheap; `refresh()` reloads
// it from MongoDB at most every REFRESH_MS (called per request by middleware), and `reload()` runs
// straight after a save. With several API processes a change reaches the others within REFRESH_MS.
const mongoose = require("mongoose");
const { Setting } = require("../models");
const { BY_KEY, FIELDS } = require("../config/systemSettings");

const REFRESH_MS = 15_000;
let stored = new Map();
let loadedAt = 0;
let loading = null;

const fromEnv = (field) => {
  if (!field.env) return undefined;
  const raw = process.env[field.env];
  if (raw === undefined || raw === "") return undefined;
  if (field.type === "int") return Number.isFinite(Number(raw)) ? Number(raw) : undefined;
  if (field.type === "bool") return raw === "true";
  return raw;
};

/** Where a setting's value comes from: "database", "environment" or "default". */
const sourceOf = (key) => {
  const field = BY_KEY.get(key);
  if (stored.has(key)) return "database";
  if (field && fromEnv(field) !== undefined) return "environment";
  return "default";
};

/** Current value of a catalog setting. */
const get = (key) => {
  const field = BY_KEY.get(key);
  if (!field) throw new Error(`Unknown setting ${key}`);
  if (stored.has(key)) return stored.get(key);
  const env = fromEnv(field);
  return env !== undefined ? env : field.default;
};

const reload = async () => {
  const rows = await Setting.find({ clinicId: null, key: { $in: FIELDS.map((f) => f.key) } }).lean();
  stored = new Map(rows.filter((row) => row.value !== undefined && row.value !== null).map((row) => [row.key, row.value]));
  loadedAt = Date.now();
};

/** Reload the snapshot if it is older than REFRESH_MS. Never throws (keeps the last snapshot). */
const refresh = async () => {
  if (Date.now() - loadedAt < REFRESH_MS || mongoose.connection.readyState !== 1) return;
  if (!loading) {
    loading = reload()
      .catch((error) => console.error("[settings] reload failed:", error?.message || error))
      .finally(() => { loading = null; });
  }
  await loading;
};

/** Test helper: forget everything loaded from the database. */
const reset = () => { stored = new Map(); loadedAt = 0; };

module.exports = { get, sourceOf, reload, refresh, reset, REFRESH_MS };
