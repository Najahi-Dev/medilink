// Browser push (Web Push with VAPID). Delivery:
//   notificationService.notifyUser → pushToUser → every device the person switched push on for.
// Control:
//   system config (super admin):  { enabled, types: { [type]: { enabled, title, body } } }
//   clinic config (clinic admin): the same shape; anything set overrides the system version.
// Keys: VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY from .env when set, otherwise generated once and kept
// in the database, so push works without any setup. (Changing keys means every device must switch
// push on again.)
const webpush = require("web-push");
const { Clinic, PushSubscription, Setting } = require("../models");
const settings = require("./settingsService");
const { PUSH_TYPES, BY_TYPE } = require("../config/pushTemplates");

const VAPID_KEY = "push.vapid";
const CONFIG_KEY = "push.config";
const TITLE_MAX = 80;
const BODY_MAX = 240;

const ROLE_NOTIFICATIONS = {
  patient: "/patient/notifications",
  doctor: "/doctor/notifications",
  receptionist: "/reception/notifications",
  clinic_admin: "/admin/notifications",
  super_admin: "/super-admin/notifications",
};

const safeSetting = (key, fallback) => {
  try {
    return settings.get(key) || fallback;
  } catch {
    return fallback;
  }
};

let vapidCache = null;
/** The VAPID key pair: from .env, else the one generated and stored on first use. */
async function vapidKeys() {
  if (vapidCache) return vapidCache;
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    vapidCache = { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
    return vapidCache;
  }
  let row = await Setting.findOne({ key: VAPID_KEY, clinicId: null }).lean();
  if (!row) {
    try {
      await Setting.create({ key: VAPID_KEY, clinicId: null, value: webpush.generateVAPIDKeys(), isSecret: true });
    } catch (error) {
      if (error.code !== 11000) throw error; // another process created it first
    }
    row = await Setting.findOne({ key: VAPID_KEY, clinicId: null }).lean();
  }
  vapidCache = { publicKey: row.value.publicKey, privateKey: row.value.privateKey };
  return vapidCache;
}

const vapidSubject = () => process.env.VAPID_SUBJECT || `mailto:${safeSetting("general.supportEmail", "admin@medilink.lk")}`;

// ---------- Configuration ----------

const readConfig = async (clinicId = null) => (await Setting.findOne({ key: CONFIG_KEY, clinicId }).lean())?.value || {};

const writeConfig = (clinicId, value, userId) =>
  Setting.updateOne({ key: CONFIG_KEY, clinicId: clinicId ?? null }, { $set: { value, updatedBy: userId } }, { upsert: true });

/** Each type as it applies: the default, then the system version, then the clinic's. */
function resolveTypes(system, clinic) {
  return PUSH_TYPES.map((def) => {
    const sys = system.types?.[def.type] || {};
    const own = clinic?.types?.[def.type] || {};
    const systemVersion = {
      enabled: sys.enabled !== false,
      title: sys.title || def.title,
      body: sys.body || def.body,
    };
    const hasClinic = clinic && (own.enabled !== undefined || own.title || own.body);
    return {
      type: def.type,
      label: def.label,
      who: def.who,
      enabled: own.enabled ?? systemVersion.enabled,
      title: own.title || systemVersion.title,
      body: own.body || systemVersion.body,
      source: hasClinic ? "clinic" : sys.enabled !== undefined || sys.title || sys.body ? "system" : "default",
      // What "Reset" goes back to: the system version for a clinic, the built-in text for the system.
      fallback: clinic ? systemVersion : { enabled: true, title: def.title, body: def.body },
    };
  });
}

/** Clean an edited config: known types only, trimmed, length-capped, empty strings dropped. */
function cleanConfig(input = {}) {
  const out = {};
  if (typeof input.enabled === "boolean") out.enabled = input.enabled;
  out.types = {};
  for (const [type, value] of Object.entries(input.types || {})) {
    if (!BY_TYPE.has(type) || !value || typeof value !== "object") continue;
    const entry = {};
    if (typeof value.enabled === "boolean") entry.enabled = value.enabled;
    if (typeof value.title === "string" && value.title.trim()) entry.title = value.title.trim().slice(0, TITLE_MAX);
    if (typeof value.body === "string" && value.body.trim()) entry.body = value.body.trim().slice(0, BODY_MAX);
    if (Object.keys(entry).length) out.types[type] = entry;
  }
  return out;
}

const render = (template, vars, max) =>
  String(template)
    .replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name] ?? "") : match))
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

// ---------- Delivery ----------

async function deliver(subscription, payload) {
  const { publicKey, privateKey } = await vapidKeys();
  try {
    await webpush.sendNotification(
      { endpoint: subscription.endpoint, keys: subscription.keys },
      JSON.stringify(payload),
      { vapidDetails: { subject: vapidSubject(), publicKey, privateKey }, TTL: 60 * 60 * 24, urgency: "normal" },
    );
    await PushSubscription.updateOne({ _id: subscription._id }, { $set: { lastSuccessAt: new Date() } });
    return true;
  } catch (error) {
    // 404/410: the browser dropped this subscription (switched off, cleared data). Forget it.
    if (error.statusCode === 404 || error.statusCode === 410) await PushSubscription.deleteOne({ _id: subscription._id });
    else console.error("[push] delivery failed:", error.statusCode || "", error.body || error.message);
    return false;
  }
}

/** Push one notification to all of a person's devices. Returns how many devices got it. */
async function pushToUser(user, { type, title, body, data = {}, notificationId }) {
  if (user.notificationPreferences?.push === false) return 0;
  const subscriptions = await PushSubscription.find({ userId: user._id }).lean();
  if (!subscriptions.length) return 0;

  const clinicId = data.clinicId || user.clinicIds?.[0] || null;
  const [system, clinic] = await Promise.all([readConfig(null), clinicId ? readConfig(clinicId) : null]);
  if (system.enabled === false || clinic?.enabled === false) return 0;
  const template = resolveTypes(system, clinic).find((t) => t.type === type) || { enabled: true, title: "{title}", body: "{body}" };
  if (!template.enabled) return 0;

  const clinicName = clinicId ? (await Clinic.findById(clinicId).select("name").lean())?.name || "" : "";
  const vars = { title, body, firstName: String(user.name || "").split(/\s+/)[0], clinic: clinicName, app: safeSetting("general.systemName", "MediLink") };
  const payload = {
    title: render(template.title, vars, TITLE_MAX) || title,
    body: render(template.body, vars, BODY_MAX),
    url: typeof data.url === "string" && data.url.startsWith("/") ? data.url : ROLE_NOTIFICATIONS[user.role] || "/",
    tag: type,
    id: notificationId ? String(notificationId) : undefined,
  };
  const results = await Promise.all(subscriptions.map((s) => deliver(s, payload)));
  return results.filter(Boolean).length;
}

/** A test push to the person's own devices (ignores the on/off switches: it checks the device). */
async function pushTest(user) {
  const subscriptions = await PushSubscription.find({ userId: user._id }).lean();
  const payload = {
    title: `${safeSetting("general.systemName", "MediLink")}: test notification`,
    body: "Browser notifications are working on this device.",
    url: ROLE_NOTIFICATIONS[user.role] || "/",
    tag: "test",
  };
  const results = await Promise.all(subscriptions.map((s) => deliver(s, payload)));
  return { devices: subscriptions.length, delivered: results.filter(Boolean).length };
}

module.exports = { vapidKeys, readConfig, writeConfig, resolveTypes, cleanConfig, render, pushToUser, pushTest, CONFIG_KEY };
