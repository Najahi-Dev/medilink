// Development helper: issue new temporary passwords for the seeded staff accounts and print them.
//
//   npm run reset-staff
//
// The seed creates these accounts with random temporary passwords that are only shown when the
// account is first created. Run this whenever you need to sign in as them again locally.
// Each account must still change its password at first sign-in. Refuses to run in production.
const path = require("path");
const crypto = require("crypto");

require("dotenv").config({ path: path.join(__dirname, "..", ".env"), quiet: true });
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const { User, LoginSession } = require("../models");

if (process.env.NODE_ENV === "production") {
  console.error("reset-staff-passwords is for local development only.");
  process.exit(1);
}

const ACCOUNTS = [
  { label: "Clinic admin", email: process.env.SEED_CLINIC_ADMIN_EMAIL || "clinic.admin@example.com" },
  { label: "Doctor", email: process.env.SEED_DOCTOR_EMAIL || "doctor@example.com" },
  { label: "Receptionist", email: process.env.SEED_RECEPTION_EMAIL || "reception@example.com" },
];

// Meets the password policy: 8+ characters, upper and lower case, a number and a symbol.
const temporaryPassword = () => `Tmp-${crypto.randomBytes(6).toString("base64url")}9a!`;

(async () => {
  const uri = process.env.DB_MODE === "atlas" ? process.env.MONGO_ATLAS_URI : process.env.MONGO_LOCAL_URI;
  await mongoose.connect(uri);
  const rows = [];
  for (const { label, email } of ACCOUNTS) {
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      rows.push({ Account: label, Email: email, "Temporary password": "(not found — run npm run seed)" });
      continue;
    }
    const password = temporaryPassword();
    user.passwordHash = await bcrypt.hash(password, 12);
    user.mustChangePassword = true;
    user.failedLoginAttempts = 0;
    user.lockUntil = undefined;
    user.isActive = true;
    user.sessionVersion += 1;
    await user.save();
    await LoginSession.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
    rows.push({ Account: label, Email: email, "Temporary password": password });
  }
  console.table(rows);
  console.info("Sign in at http://localhost:3000/login — you'll be asked to choose a new password first.");
  await mongoose.disconnect();
})().catch((error) => {
  console.error("Reset failed:", error.message);
  process.exit(1);
});
