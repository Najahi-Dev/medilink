let provider;

const configureSmsProvider = (smsProvider) => {
  if (typeof smsProvider !== "function") throw new TypeError("SMS provider must be a function");
  provider = smsProvider;
};

const sendSms = async (to, message) => {
  if (provider) return provider({ to, message });
  if (!process.env.SMS_PROVIDER_URL) {
    if (process.env.NODE_ENV === "production") throw new Error("SMS_PROVIDER_URL is required in production");
    console.info(`[sms stub] ${message} -> ${to}`);
    return { accepted: true, provider: "development-stub" };
  }
  const response = await fetch(process.env.SMS_PROVIDER_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(process.env.SMS_PROVIDER_TOKEN ? { authorization: `Bearer ${process.env.SMS_PROVIDER_TOKEN}` } : {}),
    },
    body: JSON.stringify({ to, message, from: process.env.SMS_FROM }),
  });
  if (!response.ok) throw new Error(`SMS provider returned HTTP ${response.status}`);
  return response.json();
};

module.exports = { sendSms, configureSmsProvider };
