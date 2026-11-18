const rateLimit = require("express-rate-limit");

// Two layers of rate limiting for authentication endpoints:
//
// 1. Per client IP (`ipLimiter`): stops one machine hammering the API. Needs `trust proxy`
//    (app.js) so req.ip is the browser's IP, not the Next.js server's.
// 2. Per account identifier (`identifierLimiter`): stops attempts against one Patient ID / email
//    from many IPs, and caps how many codes can be sent to one person (SMS cost).
//
// Stores are in-memory. With more than one API instance, plug in a shared store
// (e.g. rate-limit-redis or rate-limit-mongo) so the counts are global.

const minutes = (value) => value * 60 * 1000;
const envNumber = (name, fallback) => Number(process.env[name]) || fallback;

const limitedMessage = (message) => ({ success: false, message, code: "RATE_LIMITED", data: null });

const ipLimiter = (name, { limit, windowMs }) => rateLimit({
  windowMs,
  limit,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  identifier: name,
  message: limitedMessage("Too many attempts from this device. Please wait a few minutes and try again."),
});

/**
 * Limit by an account identifier taken from the request body. Requests without an identifier
 * are not counted here (the IP limiter still applies).
 * @param {string} name bucket name
 * @param {(req: import("express").Request) => string | undefined} pick returns the identifier
 * @param {{ limit: number, windowMs: number, includeIp?: boolean }} options
 */
const identifierLimiter = (name, pick, { limit, windowMs, includeIp = false }) => rateLimit({
  windowMs,
  limit,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  identifier: name,
  skip: (req) => !pick(req),
  keyGenerator: (req) => `${name}:${pick(req)}${includeIp ? `:${rateLimit.ipKeyGenerator(req.ip || "")}` : ""}`,
  message: limitedMessage("Too many attempts for this account. Please wait a few minutes and try again."),
});

const normalise = {
  patientId: (req) => (typeof req.body?.patientId === "string" ? req.body.patientId.trim() : undefined),
  email: (req) => (typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : undefined),
  nic: (req) => (typeof req.body?.nic === "string" ? req.body.nic.trim().toUpperCase() : undefined),
};

const authIp = ipLimiter("auth-ip", {
  limit: envNumber("AUTH_RATE_LIMIT_PER_IP", 60),
  windowMs: minutes(15),
});

module.exports = {
  /** Every public auth endpoint: per-IP ceiling. */
  authIp,
  /** Code sends to one Patient ID (login codes). Caps SMS/email cost per person. */
  patientCodeSend: identifierLimiter("patient-code-send", normalise.patientId, {
    limit: envNumber("OTP_SENDS_PER_ACCOUNT", 6),
    windowMs: minutes(60),
  }),
  /**
   * Code checks for one Patient ID from one IP. Keyed by ID + IP so a stranger guessing codes
   * from elsewhere cannot block the real patient's own attempts.
   */
  patientCodeVerify: identifierLimiter("patient-code-verify", normalise.patientId, {
    limit: 10,
    windowMs: minutes(15),
    includeIp: true,
  }),
  /** Staff password attempts per email (on top of the account lock after 5 failures). */
  staffLogin: identifierLimiter("staff-login", normalise.email, { limit: 10, windowMs: minutes(15) }),
  /** Password-reset code sends per email. */
  staffResetSend: identifierLimiter("staff-reset-send", normalise.email, { limit: 5, windowMs: minutes(60) }),
  /** Patient ID recovery attempts per NIC. */
  recovery: identifierLimiter("patient-recovery", normalise.nic, { limit: 6, windowMs: minutes(60) }),
  /** Token refresh per IP (normal clients refresh at most every few minutes). */
  refresh: ipLimiter("refresh", { limit: 120, windowMs: minutes(15) }),
};
