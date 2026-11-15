const nodemailer = require("nodemailer");

let transport;
const getTransport = () => {
  if (transport) return transport;
  if (!process.env.SMTP_HOST) {
    return {
      sendMail: async ({ to, subject, text }) => {
        if (process.env.NODE_ENV === "production") throw new Error("SMTP_HOST is required in production");
        console.info(`[email stub] ${subject} -> ${to}\n${text}`);
        return { messageId: "development-stub" };
      },
    };
  }
  transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === "true",
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  return transport;
};

const sendEmail = (to, subject, text) =>
  getTransport().sendMail({ from: process.env.EMAIL_FROM, to, subject, text });

module.exports = { sendEmail };
