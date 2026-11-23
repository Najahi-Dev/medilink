// HTML email templates. Every template returns { subject, text, html }: the plain-text part is what
// screen readers, smartwatches and text-only clients show, the HTML part is what most people see.
//
// Email HTML is not web HTML: no scripts (so no real "copy" button), little CSS support, and
// Outlook still renders with Word. So: table layout, inline styles, system fonts, no images (they
// are blocked by default in many clients), and colours written out (the app's design tokens don't
// exist in an inbox).

const BRAND = "#0369A1"; // app "primary" (sky-700): white text on it passes WCAG AA
const INK = "#0F172A";
const MUTED = "#475569";
const LINE = "#E2E8F0";
const WELL = "#F1F5F9";
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const MONO = "'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace";

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** The site address patients and staff open (first FRONTEND_URL entry). */
const siteUrl = () =>
  ((process.env.FRONTEND_URL || "").split(",").map((s) => s.trim()).find(Boolean) || "http://localhost:3000").replace(/\/+$/, "");

const ROLE_LABEL = { doctor: "Doctor", receptionist: "Reception", clinic_admin: "Clinic admin", super_admin: "Super admin" };

/** The shared frame: brand header, white card, footer. `body` is trusted HTML built here. */
function layout({ preheader, body }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>MediLink</title>
</head>
<body style="margin:0;padding:0;background:${WELL};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${WELL};">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${WELL};">
  <tr><td align="center" style="padding:32px 12px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
      <tr><td style="padding:0 4px 20px 4px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td style="width:36px;height:36px;background:${BRAND};border-radius:9px;color:#ffffff;font:700 18px/36px ${FONT};text-align:center;">M</td>
          <td style="padding-left:10px;font:700 20px/1 ${FONT};color:${INK};">MediLink</td>
        </tr></table>
      </td></tr>
      <tr><td style="background:#ffffff;border:1px solid ${LINE};border-radius:14px;padding:32px 28px;font:400 16px/1.6 ${FONT};color:${INK};">
${body}
      </td></tr>
      <tr><td style="padding:20px 8px 0 8px;font:400 12px/1.6 ${FONT};color:${MUTED};text-align:center;">
        This is an automated message from MediLink, so replies aren't read.<br>
        MediLink staff will never ask you for your password.
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}

const COPY = {
  welcome: {
    subject: "Welcome to MediLink - your staff account is ready",
    heading: "Your staff account is ready",
    intro: "An account has been created for you on MediLink. Sign in with the temporary password below, then choose your own password.",
    preheader: "Your MediLink sign-in details and temporary password.",
  },
  reset: {
    subject: "Your MediLink password was reset",
    heading: "Your password was reset",
    intro: "An administrator reset your MediLink password, and you have been signed out on all devices. Sign in with the temporary password below, then choose a new password.",
    preheader: "Sign in with this temporary password, then choose a new one.",
  },
  role: {
    subject: "Your MediLink role has changed",
    heading: "Your role has changed",
    intro: "An administrator changed your role on MediLink, and you have been signed out on all devices. Sign in with the temporary password below, then choose a new password.",
    preheader: "Your new MediLink role and a temporary password.",
  },
};

/**
 * Temporary-password email for staff: a new account ("welcome"), an admin password reset
 * ("reset") or a role change ("role"). `clinicName` and `role` are shown when known.
 */
function temporaryPasswordEmail({ kind = "welcome", name, email, role, clinicName, password }) {
  const copy = COPY[kind] || COPY.welcome;
  const firstName = String(name || "").trim().split(/\s+/)[0] || "there";
  const signInUrl = `${siteUrl()}/login`;
  const roleLabel = ROLE_LABEL[role] || "";
  const details = [
    ["Sign-in email", email],
    roleLabel && ["Role", roleLabel],
    clinicName && ["Clinic", clinicName],
  ].filter(Boolean);

  const detailRows = details
    .map(([k, v], i) => `<tr>
          <td style="padding:10px 0;${i ? `border-top:1px solid ${LINE};` : ""}font:400 14px/1.4 ${FONT};color:${MUTED};width:130px;">${escapeHtml(k)}</td>
          <td style="padding:10px 0;${i ? `border-top:1px solid ${LINE};` : ""}font:600 14px/1.4 ${FONT};color:${INK};word-break:break-all;">${escapeHtml(v)}</td>
        </tr>`)
    .join("");

  const html = layout({
    preheader: copy.preheader,
    body: `        <h1 style="margin:0 0 8px 0;font:700 24px/1.3 ${FONT};color:${INK};">${escapeHtml(copy.heading)}</h1>
        <p style="margin:0 0 20px 0;">Hello ${escapeHtml(firstName)},</p>
        <p style="margin:0 0 24px 0;color:${MUTED};">${escapeHtml(copy.intro)}</p>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px 0;">
        ${detailRows}
        </table>

        <p style="margin:0 0 8px 0;font:600 13px/1 ${FONT};color:${MUTED};letter-spacing:0.04em;text-transform:uppercase;">Temporary password</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 8px 0;">
          <tr><td style="background:${WELL};border:2px dashed ${BRAND};border-radius:10px;padding:16px;text-align:center;">
            <span style="font:700 22px/1.3 ${MONO};letter-spacing:0.06em;color:${INK};word-break:break-all;-webkit-user-select:all;user-select:all;">${escapeHtml(password)}</span>
          </td></tr>
        </table>
        <p style="margin:0 0 28px 0;font:400 13px/1.5 ${FONT};color:${MUTED};">To copy it: click the password (or tap and hold on a phone) to select all of it, then copy. Type it carefully if you can't copy: letters are case-sensitive. It works for one sign-in only.</p>

        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px 0;"><tr>
          <td style="border-radius:10px;background:${BRAND};">
            <a href="${escapeHtml(signInUrl)}" style="display:inline-block;padding:14px 28px;font:600 16px/1 ${FONT};color:#ffffff;text-decoration:none;border-radius:10px;">Sign in to MediLink</a>
          </td>
        </tr></table>

        <p style="margin:0 0 8px 0;font:600 15px/1.4 ${FONT};color:${INK};">What happens next</p>
        <ol style="margin:0 0 24px 0;padding-left:20px;color:${MUTED};font:400 14px/1.7 ${FONT};">
          <li>Sign in with your email and the temporary password.</li>
          <li>Choose a new password you haven't used anywhere else.</li>
          <li>You're taken to your MediLink workspace.</li>
        </ol>

        <p style="margin:0;padding:14px 16px;background:${WELL};border-radius:10px;font:400 13px/1.6 ${FONT};color:${MUTED};">
          <strong style="color:${INK};">Didn't expect this email?</strong> Don't use the password. Contact your clinic administrator so they can secure your account.
        </p>`,
  });

  const text = [
    `Hello ${firstName},`,
    "",
    copy.intro,
    "",
    ...details.map(([k, v]) => `${k}: ${v}`),
    `Temporary password: ${password}`,
    "",
    `Sign in: ${signInUrl}`,
    "",
    "What happens next:",
    "1. Sign in with your email and the temporary password.",
    "2. Choose a new password you haven't used anywhere else.",
    "3. You're taken to your MediLink workspace.",
    "",
    "Didn't expect this email? Don't use the password. Contact your clinic administrator.",
    "MediLink staff will never ask you for your password.",
  ].join("\n");

  return { subject: copy.subject, text, html };
}

module.exports = { temporaryPasswordEmail, escapeHtml, siteUrl };
