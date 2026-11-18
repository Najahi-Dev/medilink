// CA-8: clinic settings (C14) for the clinic admin's own clinic. Each section saves as a whole
// (all or nothing) or resets to the system values. Every change is audited.
const { body, param } = require("express-validator");
const { Setting } = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const { writeAudit } = require("../services/auditService");
const clinicSettings = require("../services/clinicSettingsService");
const { SECTIONS, SECTION_BY_ID, PLACEHOLDERS } = require("../config/clinicSettings");

const view = async (clinicId) => {
  const values = await clinicSettings.resolve(clinicId);
  return SECTIONS.map((s) => ({
    id: s.id,
    label: s.label,
    description: s.description,
    fields: s.fields.map(({ system: _system, ...f }) => ({ ...f, value: values[f.key].value, source: values[f.key].source })),
  }));
};

const check = (field, raw) => {
  if (field.type === "bool") {
    if (typeof raw !== "boolean") throw new Error("Choose on or off.");
    return { value: raw };
  }
  if (field.type === "int") {
    if (raw === "" || raw === null || raw === undefined) return { remove: true };
    const n = Number(raw);
    if (!Number.isInteger(n) || n < field.min || n > field.max) throw new Error(`Enter a whole number from ${field.min} to ${field.max}.`);
    return { value: n };
  }
  const text = typeof raw === "string" ? raw.trim() : "";
  if (!text) return { remove: true };
  if (text.length > field.maxLength) throw new Error(`Use ${field.maxLength} characters or fewer.`);
  const unknown = [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((name) => !PLACEHOLDERS.includes(name));
  if (unknown.length) throw new Error(`Use only ${PLACEHOLDERS.map((p) => `{${p}}`).join(", ")}. Not {${unknown[0]}}.`);
  return { value: text };
};

exports.get = asyncHandler(async (req, res) => {
  clinicSettings.clear(req.clinicId);
  return response(res, 200, "Clinic settings", { sections: await view(req.clinicId), placeholders: PLACEHOLDERS });
});

exports.save = asyncHandler(async (req, res) => {
  const section = SECTION_BY_ID.get(req.params.section);
  if (!section) throw new AppError("Settings section not found", 404);
  const values = req.body.values || {};
  const unknown = Object.keys(values).filter((k) => !section.fields.some((f) => f.key === k));
  if (unknown.length) throw new AppError(`Unknown setting: ${unknown.join(", ")}`, 422, "UNKNOWN_SETTING");
  const errors = [];
  const plan = [];
  for (const field of section.fields) {
    if (!(field.key in values)) continue;
    try {
      plan.push({ field, ...check(field, values[field.key]) });
    } catch (error) {
      errors.push({ field: field.key, message: error.message });
    }
  }
  if (errors.length) throw new AppError("Some settings need fixing", 422, "VALIDATION_FAILED", { errors });

  clinicSettings.clear(req.clinicId);
  const before = await clinicSettings.resolve(req.clinicId);
  await Promise.all(plan.map((p) => (p.remove
    ? Setting.deleteOne({ key: p.field.key, clinicId: req.clinicId })
    : Setting.updateOne({ key: p.field.key, clinicId: req.clinicId }, { $set: { value: p.value, isSecret: false, updatedBy: req.user._id } }, { upsert: true }))));
  clinicSettings.clear(req.clinicId);
  const after = await clinicSettings.resolve(req.clinicId);
  const changed = section.fields.map((f) => f.key).filter((k) => JSON.stringify(before[k].value) !== JSON.stringify(after[k].value) || before[k].source !== after[k].source);
  if (changed.length) {
    await writeAudit(req, {
      action: "clinic.settings.saved",
      entity: "Setting",
      clinicId: req.clinicId,
      before: { section: section.id, ...Object.fromEntries(changed.map((k) => [k, before[k].value])) },
      after: { section: section.id, ...Object.fromEntries(changed.map((k) => [k, after[k].value])) },
    });
  }
  const sections = await view(req.clinicId);
  return response(res, 200, changed.length ? "Settings saved" : "Nothing changed", { section: sections.find((s) => s.id === section.id), changed });
});

exports.reset = asyncHandler(async (req, res) => {
  const section = SECTION_BY_ID.get(req.params.section);
  if (!section) throw new AppError("Settings section not found", 404);
  const result = await Setting.deleteMany({ clinicId: req.clinicId, key: { $in: section.fields.map((f) => f.key) } });
  clinicSettings.clear(req.clinicId);
  if (result.deletedCount) await writeAudit(req, { action: "clinic.settings.reset", entity: "Setting", clinicId: req.clinicId, after: { section: section.id, removed: result.deletedCount } });
  const sections = await view(req.clinicId);
  return response(res, 200, result.deletedCount ? "Settings reset" : "Already using the system values", { section: sections.find((s) => s.id === section.id), removed: result.deletedCount });
});

/** Preview a template with sample details (no appointment needed). */
exports.preview = (template) => clinicSettings.fill(template, { patient: "Nimal", doctor: "Dr Perera", clinic: "Central Clinic", date: "Tue, Nov 24", time: "9:30 AM", reason: "The doctor is unwell" });

exports.validators = {
  section: [param("section").isIn(SECTIONS.map((s) => s.id))],
  save: [param("section").isIn(SECTIONS.map((s) => s.id)), body("values").isObject()],
};
