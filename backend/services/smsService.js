const settings = require("./settingsService");

// SMS delivery. The provider is a system setting (S8 Integrations → "SMS provider"):
//  • smslenz: SMSlenz (https://smslenz.lk/developers/api), POST /api/send-sms with user_id,
//    api_key, sender_id, contact (+94…) and message. It answers { success, message, data }.
//  • custom:  POST { to, message, from } as JSON to any URL, with an optional Bearer token.
// Without credentials, development logs the message instead; production refuses.

const SMSLENZ_URL = "https://smslenz.lk/api/send-sms";
const TIMEOUT_MS = 10_000;
const MAX_LENGTH = 1500; // SMSlenz limit

let provider;

const configureSmsProvider = (smsProvider) => {
  if (typeof smsProvider !== "function") throw new TypeError("SMS provider must be a function");
  provider = smsProvider;
};

/** Sri Lankan numbers in the +94 format SMSlenz expects: "077 123 4567" / "94771234567" → "+94771234567". */
const toSriLankanE164 = (number) => {
  const digits = String(number || "").replace(/[^\d+]/g, "");
  if (/^\+\d{8,15}$/.test(digits)) return digits;
  if (/^0\d{9}$/.test(digits)) return `+94${digits.slice(1)}`;
  if (/^94\d{9}$/.test(digits)) return `+${digits}`;
  if (/^7\d{8}$/.test(digits)) return `+94${digits}`;
  throw new Error("This phone number can't receive SMS. Use a number like +94771234567.");
};

const devStub = (missing, to, message) => {
  if (process.env.NODE_ENV === "production") throw new Error(`SMS is not configured: ${missing}`);
  console.info(`[sms stub] ${message} -> ${to}`);
  return { accepted: true, provider: "development-stub" };
};

const sendViaSmslenz = async (to, message) => {
  const userId = settings.get("integrations.smslenzUserId");
  const apiKey = settings.get("integrations.smslenzApiKey");
  const senderId = settings.get("notifications.smsFrom");
  if (!userId || !apiKey || !senderId) return devStub("SMSlenz user ID, API key and sender ID are required", to, message);

  const contact = toSriLankanE164(to);
  let response;
  try {
    response = await fetch(SMSLENZ_URL, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ user_id: String(userId), api_key: apiKey, sender_id: senderId, contact, message: message.slice(0, MAX_LENGTH) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new Error(`SMSlenz could not be reached (${error?.name === "TimeoutError" ? "timed out" : error?.message || "network error"})`);
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || body?.success !== true) {
    // Never include the request (it holds the API key) in the error.
    throw new Error(`SMSlenz refused the message (HTTP ${response.status}${body?.message ? `: ${body.message}` : ""})`);
  }
  return {
    accepted: true,
    provider: "smslenz",
    campaignId: body.data?.campaign_id ?? null,
    pages: body.data?.pages ?? null,
    creditBalance: body.data?.sms_credit_balance ?? null,
  };
};

const sendViaCustom = async (to, message) => {
  const url = settings.get("integrations.smsProviderUrl");
  const token = settings.get("integrations.smsProviderToken");
  if (!url) return devStub("SMS provider URL is required", to, message);
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ to, message, from: settings.get("notifications.smsFrom") || undefined }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`SMS provider returned HTTP ${response.status}`);
  return response.json();
};

const sendSms = async (to, message) => {
  if (provider) return provider({ to, message });
  return settings.get("integrations.smsProvider") === "custom" ? sendViaCustom(to, message) : sendViaSmslenz(to, message);
};

module.exports = { sendSms, configureSmsProvider, toSriLankanE164 };
