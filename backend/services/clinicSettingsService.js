// Clinic settings (C14): this clinic's value → system value (S8) → default, cached per clinic for
// a few seconds, plus rendering of the patient message templates in the clinic's time zone.
const mongoose = require("mongoose");
const { Appointment, Clinic, Setting } = require("../models");
const { FIELDS, BY_KEY } = require("../config/clinicSettings");
const systemSettings = require("./settingsService");
const { BY_KEY: SYSTEM_KEYS } = require("../config/systemSettings");
const { APP_TIMEZONE } = require("./auditService");

const TTL_MS = 15_000;
const cache = new Map();

// The super admin's value, if they (or .env) set one; otherwise fall through to this catalog's default.
const systemValue = (field) =>
  field.system && SYSTEM_KEYS.has(field.key) && systemSettings.sourceOf(field.key) !== "default" ? systemSettings.get(field.key) : undefined;

/** Every clinic setting for one clinic: { key: { value, source } }. */
const resolve = async (clinicId) => {
  const id = String(clinicId);
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.values;
  // This clinic's rows, plus older system-wide rows (clinicId null) for keys outside the S8 catalog.
  const rows = mongoose.connection.readyState === 1
    ? await Setting.find({ clinicId: { $in: [clinicId, null] }, key: { $in: FIELDS.map((f) => f.key) } }).lean()
    : [];
  const usable = rows.filter((r) => r.value !== undefined && r.value !== null);
  const saved = new Map(usable.filter((r) => r.clinicId).map((r) => [r.key, r.value]));
  const global = new Map(usable.filter((r) => !r.clinicId).map((r) => [r.key, r.value]));
  const values = Object.fromEntries(FIELDS.map((f) => {
    if (saved.has(f.key)) return [f.key, { value: saved.get(f.key), source: "clinic" }];
    if (!SYSTEM_KEYS.has(f.key) && global.has(f.key)) return [f.key, { value: global.get(f.key), source: "system" }];
    const sys = systemValue(f);
    if (sys !== undefined) return [f.key, { value: sys, source: "system" }];
    return [f.key, { value: f.default, source: "default" }];
  }));
  cache.set(id, { at: Date.now(), values });
  return values;
};

const get = async (clinicId, key) => {
  if (!BY_KEY.has(key)) throw new Error(`Unknown clinic setting ${key}`);
  return (await resolve(clinicId))[key].value;
};

const clear = (clinicId) => cache.delete(String(clinicId));

/** "Hi {patient}" + { patient: "Ann" } → "Hi Ann". Unknown placeholders are left as written. */
const fill = (template, vars) => template.replace(/\{(\w+)\}/g, (match, name) => (vars[name] !== undefined && vars[name] !== null ? String(vars[name]) : match));

/**
 * The patient message for an appointment, from the clinic's template, with the date and time in
 * clinic time. Never throws: falls back to a plain sentence if anything is missing.
 */
const appointmentMessage = async (appointmentId, templateKey, extra = {}) => {
  try {
    const a = await Appointment.findById(appointmentId)
      .populate("patientId", "name")
      .populate({ path: "doctorId", select: "userId", populate: { path: "userId", select: "name" } })
      .lean();
    const clinic = await Clinic.findById(a.clinicId).select("name timezone").lean();
    const timeZone = clinic?.timezone || APP_TIMEZONE;
    const date = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone }).format(a.startsAt);
    const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone }).format(a.startsAt);
    const template = await get(a.clinicId, templateKey);
    return fill(template, {
      patient: a.patientId?.name?.split(" ")[0] ?? "there",
      doctor: a.doctorId?.userId?.name ?? "your doctor",
      clinic: clinic?.name ?? "the clinic",
      date,
      time,
      reason: extra.reason ?? "not given",
    });
  } catch (error) {
    console.error(`[clinic-settings] message ${templateKey} failed:`, error?.message || error);
    return extra.fallback ?? "Your appointment has been updated. Open MediLink for the details.";
  }
};

module.exports = { resolve, get, clear, fill, appointmentMessage };
