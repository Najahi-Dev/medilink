const settings = require("./settingsService");

let provider;

const configureSmsProvider = (smsProvider) => {
  if (typeof smsProvider !== "function") throw new TypeError("SMS provider must be a function");
  provider = smsProvider;
};

const sendSms = async (to, message) => {
  if (provider) return provider({ to, message });
  const url = settings.get("integrations.smsProviderUrl");
  const token = settings.get("integrations.smsProviderToken");
  if (!url) {
    if (process.env.NODE_ENV === "production") throw new Error("SMS_PROVIDER_URL is required in production");
    console.info(`[sms stub] ${message} -> ${to}`);
    return { accepted: true, provider: "development-stub" };
  }
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ to, message, from: settings.get("notifications.smsFrom") || undefined }),
  });
  if (!response.ok) throw new Error(`SMS provider returned HTTP ${response.status}`);
  return response.json();
};

module.exports = { sendSms, configureSmsProvider };
