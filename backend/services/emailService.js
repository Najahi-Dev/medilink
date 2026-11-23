const nodemailer = require("nodemailer");
const settings = require("./settingsService");

// SMTP comes from system settings (S8 Integrations), falling back to .env. The transport is
// rebuilt whenever those settings change.
let transport;
let transportKey;
const getTransport = () => {
  const smtp = {
    host: settings.get("integrations.smtpHost"),
    port: settings.get("integrations.smtpPort"),
    secure: settings.get("integrations.smtpSecure"),
    user: settings.get("integrations.smtpUser"),
    pass: settings.get("integrations.smtpPass"),
  };
  const key = JSON.stringify(smtp);
  if (transport && transportKey === key) return transport;
  if (!smtp.host) {
    return {
      sendMail: async ({ to, subject, text }) => {
        if (process.env.NODE_ENV === "production") throw new Error("SMTP_HOST is required in production");
        console.info(`[email stub] ${subject} -> ${to}\n${text}`);
        return { messageId: "development-stub" };
      },
    };
  }
  transport = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: smtp.user ? { user: smtp.user, pass: smtp.pass } : undefined,
    // Fail fast. Nodemailer waits up to 2 minutes by default, and a host that blocks SMTP ports
    // (e.g. some cloud plans block 25/465/587) just drops packets, so requests would hang until
    // the frontend's own timeout turned them into a vague 500.
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  transportKey = key;
  return transport;
};

/** Send an email. `html` is optional; `text` is always sent too, for clients that can't show HTML. */
const sendEmail = (to, subject, text, html) =>
  getTransport().sendMail({ from: settings.get("notifications.emailFrom") || undefined, to, subject, text, ...(html ? { html } : {}) });

/** Send a template from services/emailTemplates.js ({ subject, text, html }). */
const sendTemplate = (to, { subject, text, html }) => sendEmail(to, subject, text, html);

module.exports = { sendEmail, sendTemplate };
