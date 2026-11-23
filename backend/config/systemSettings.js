// System settings catalog (screen S8). Each tab is saved as a whole by a super admin.
//
// A setting's value comes from, in order: the database (saved on the settings screen), the server
// environment (`env`, the .env file), then `default`. Saving an empty value removes the database
// value, so the environment or default applies again. Secrets are never sent back to the browser.
//
// Types: string, email, url, text (multi-line), int (min/max), bool, select (options), secret.
// The two appointment keys keep their old names: clinic admins can still override them per clinic.

const TABS = [
  {
    id: "general",
    label: "General",
    description: "How MediLink names itself and where people can get help.",
    fields: [
      { key: "general.systemName", label: "System name", type: "string", default: "MediLink", required: true, maxLength: 60 },
      { key: "general.supportEmail", label: "Support email", type: "email", default: "", help: "Shown to people who can't sign in." },
      { key: "general.supportPhone", label: "Support phone", type: "string", default: "", maxLength: 30, inputMode: "tel" },
    ],
  },
  {
    id: "security",
    label: "Security",
    description: "Sign-in limits for every account.",
    fields: [
      { key: "security.maxFailedLogins", label: "Failed sign-ins before lock", type: "int", min: 3, max: 10, default: 5, unit: "attempts" },
      { key: "security.lockoutMinutes", label: "Lock the account for", type: "int", min: 5, max: 1440, default: 15, unit: "minutes" },
      { key: "security.otpExpiryMinutes", label: "Sign-in code expires after", type: "int", min: 1, max: 30, default: 5, unit: "minutes", env: "OTP_EXPIRES_MINUTES" },
      { key: "security.otpMaxAttempts", label: "Wrong codes allowed", type: "int", min: 3, max: 10, default: 5, unit: "attempts", env: "OTP_MAX_ATTEMPTS" },
      { key: "security.otpResendCooldownSeconds", label: "Wait before sending a new code", type: "int", min: 30, max: 600, default: 60, unit: "seconds", env: "OTP_RESEND_COOLDOWN_SECONDS" },
      { key: "security.patientIdResendCooldownSeconds", label: "Wait before resending a patient ID", type: "int", min: 60, max: 3600, default: 300, unit: "seconds", env: "PATIENT_ID_RESEND_COOLDOWN_SECONDS" },
    ],
  },
  {
    id: "notifications",
    label: "Notifications",
    description: "Appointment messages sent by email and SMS. Sign-in codes are always sent.",
    fields: [
      { key: "notifications.emailEnabled", label: "Send appointment emails", type: "bool", default: true },
      { key: "notifications.smsEnabled", label: "Send appointment text messages", type: "bool", default: true },
    ],
  },
  {
    id: "payments",
    label: "Payments",
    description: "Online card payments through PayHere.",
    fields: [
      { key: "payments.onlineEnabled", label: "Accept online payments", type: "bool", default: true },
      { key: "payments.payhereMode", label: "PayHere mode", type: "select", options: [{ value: "sandbox", label: "Sandbox (testing)" }, { value: "live", label: "Live" }], default: "sandbox", env: "PAYHERE_MODE" },
      { key: "payments.payhereMerchantId", label: "Merchant ID", type: "string", default: "", maxLength: 40, env: "PAYHERE_MERCHANT_ID" },
      { key: "payments.payhereMerchantSecret", label: "Merchant secret", type: "secret", default: "", env: "PAYHERE_MERCHANT_SECRET" },
      { key: "payments.payhereReturnUrl", label: "Return URL", type: "url", default: "", env: "PAYHERE_RETURN_URL", help: "Where PayHere sends the patient after paying." },
      { key: "payments.payhereCancelUrl", label: "Cancel URL", type: "url", default: "", env: "PAYHERE_CANCEL_URL" },
      { key: "payments.payhereNotifyUrl", label: "Notify URL", type: "url", default: "", env: "PAYHERE_NOTIFY_URL", help: "PayHere confirms payments here. It must be reachable from the internet." },
      { key: "payments.payhereDefaultCity", label: "Default city", type: "string", default: "Colombo", maxLength: 60, env: "PAYHERE_DEFAULT_CITY" },
    ],
  },
  {
    id: "appointments",
    label: "Appointments",
    description: "Defaults for every clinic. A clinic admin can change them for their own clinic.",
    fields: [
      { key: "bookingWindowDays", label: "Patients can book up to", type: "int", min: 1, max: 90, default: 30, unit: "days ahead" },
      { key: "cancellationCutoffHours", label: "Patients can cancel up to", type: "int", min: 0, max: 168, default: 24, unit: "hours before" },
    ],
  },
  {
    // Keys keep their "integrations." prefix so saved values and .env names carry over unchanged.
    id: "email",
    label: "Email",
    description: "The mail server (SMTP) MediLink sends from: staff passwords, sign-in codes when SMS is off, reminders. Until it is set up, development only logs emails on the server.",
    fields: [
      { key: "notifications.emailFrom", label: "Email sender", type: "string", default: "", maxLength: 120, env: "EMAIL_FROM", help: "Use a sender your email provider has verified, for example: MediLink <no-reply@yourclinic.lk>" },
      { key: "integrations.smtpHost", label: "SMTP host", type: "string", default: "", maxLength: 200, env: "SMTP_HOST" },
      { key: "integrations.smtpPort", label: "SMTP port", type: "int", min: 1, max: 65535, default: 587, env: "SMTP_PORT" },
      { key: "integrations.smtpSecure", label: "Use TLS from the start (port 465)", type: "bool", default: false, env: "SMTP_SECURE" },
      { key: "integrations.smtpUser", label: "SMTP user name", type: "string", default: "", maxLength: 200, env: "SMTP_USER" },
      { key: "integrations.smtpPass", label: "SMTP password", type: "secret", default: "", env: "SMTP_PASS" },
    ],
  },
  {
    id: "sms",
    label: "SMS",
    description: "The text message provider for sign-in codes, Patient IDs and reminders. Until it is set up, development only logs messages on the server.",
    fields: [
      { key: "integrations.smsEnabled", label: "Send text messages (SMS)", type: "bool", default: true, env: "SMS_ENABLED", help: "Off: MediLink sends no SMS at all, not even sign-in codes. Patients get their codes and Patient ID by email instead." },
      { key: "integrations.smsProvider", label: "SMS provider", type: "select", options: [{ value: "smslenz", label: "SMSlenz" }, { value: "custom", label: "Custom web address" }], default: "smslenz", env: "SMS_PROVIDER" },
      { key: "integrations.smslenzUserId", label: "SMSlenz user ID", type: "string", default: "", maxLength: 20, inputMode: "numeric", env: "SMSLENZ_USER_ID", help: "From API settings in your SMSlenz account." },
      { key: "integrations.smslenzApiKey", label: "SMSlenz API key", type: "secret", default: "", env: "SMSLENZ_API_KEY" },
      { key: "notifications.smsFrom", label: "SMS sender ID", type: "string", default: "", maxLength: 11, env: "SMS_FROM", help: "Your approved sender ID, exactly as SMSlenz shows it (capitals matter). Use SMSlenzDEMO while testing." },
      { key: "integrations.smsProviderUrl", label: "Custom SMS web address", type: "url", default: "", env: "SMS_PROVIDER_URL", help: "Only for the custom provider: we POST { to, message, from } as JSON." },
      { key: "integrations.smsProviderToken", label: "Custom SMS token", type: "secret", default: "", env: "SMS_PROVIDER_TOKEN", help: "Only for the custom provider: sent as a Bearer token." },
    ],
  },
  {
    id: "maintenance",
    label: "Maintenance",
    description: "Close MediLink to everyone except super admins while you work on it.",
    fields: [
      { key: "maintenance.enabled", label: "Maintenance mode", type: "bool", default: false, help: "Patients and staff are signed out of every screen and can't sign in until you turn it off." },
      { key: "maintenance.message", label: "Message people see", type: "text", default: "MediLink is closed for maintenance. Please try again soon.", required: true, maxLength: 300 },
    ],
  },
];

const FIELDS = TABS.flatMap((tab) => tab.fields.map((field) => ({ ...field, tab: tab.id })));
const BY_KEY = new Map(FIELDS.map((field) => [field.key, field]));
const TAB_BY_ID = new Map(TABS.map((tab) => [tab.id, tab]));

module.exports = { TABS, FIELDS, BY_KEY, TAB_BY_ID };
