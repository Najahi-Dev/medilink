// Appointment QR codes. Each appointment gets an unguessable scan code (not its id, so a photo of
// one QR can't be used to walk through others). The QR holds <frontend>/scan/<code>: a phone camera
// opens it, a USB desk scanner types it. What the link shows depends on who is signed in.
const crypto = require("crypto");
const QRCode = require("qrcode");
const { Appointment } = require("../models");

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I
const newCode = () => Array.from({ length: 12 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join("");

const frontendUrl = () => ((process.env.FRONTEND_URL || "").split(",").map((s) => s.trim()).find(Boolean) || "http://localhost:3000").replace(/\/+$/, "");

/** The appointment's scan code, created the first time it's needed. */
const ensureScanCode = async (appointment) => {
  if (appointment.scanCode) return appointment.scanCode;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = newCode();
    const updated = await Appointment.findOneAndUpdate({ _id: appointment._id, scanCode: { $exists: false } }, { $set: { scanCode: code } }, { returnDocument: "after" }).select("scanCode").lean().catch((e) => (e.code === 11000 ? null : Promise.reject(e)));
    if (updated?.scanCode) return updated.scanCode;
    const existing = await Appointment.findById(appointment._id).select("scanCode").lean();
    if (existing?.scanCode) return existing.scanCode;
  }
  throw new Error("Unable to allocate a scan code");
};

/** { code, url, svg }: the SVG draws its dark modules in currentColor and has no background. */
const qrFor = async (appointment) => {
  const code = await ensureScanCode(appointment);
  const url = `${frontendUrl()}/scan/${code}`;
  const svg = (await QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#000000ff", light: "#ffffff00" } }))
    .replace(/stroke="#000000"/g, 'stroke="currentColor"')
    .replace(/fill="#000000"/g, 'fill="currentColor"')
    .replace(/<path fill="#ffffff" fill-opacity="0"[^>]*\/>/, "");
  return { code, url, svg };
};

/** Pull a scan code (or an 8-character booking reference) out of whatever was scanned or typed. */
const parseScanInput = (input) => {
  const s = String(input || "").trim();
  const fromUrl = s.match(/\/scan\/([A-Za-z0-9]{6,20})/);
  if (fromUrl) return { code: fromUrl[1].toUpperCase() };
  const bare = s.replace(/[\s-]/g, "").toUpperCase();
  if (/^[A-Z2-9]{12}$/.test(bare)) return { code: bare };
  if (/^[0-9A-F]{8}$/.test(bare)) return { reference: bare.toLowerCase() };
  return null;
};

module.exports = { ensureScanCode, qrFor, parseScanInput, frontendUrl };
