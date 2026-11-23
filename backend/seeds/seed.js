require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });

const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const connectDB = require("../config/db");
const { sendTemplate } = require("../services/emailService");
const { temporaryPasswordEmail } = require("../services/emailTemplates");
const {
  User,
  Clinic,
  ClinicStaff,
  Specialization,
  Doctor,
  Service,
  Setting,
} = require("../models");

const ensureUser = async ({ email, role, name, mobile, password, mustChangePassword = false }) => {
  let user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    const temporaryPassword = password || `${crypto.randomBytes(12).toString("base64url")}A1!`;
    user = await User.create({
      email,
      role,
      name,
      mobile,
      passwordHash: await bcrypt.hash(temporaryPassword, 12),
      mustChangePassword,
    });
    if (role !== "super_admin") {
      try {
        await sendTemplate(email, temporaryPasswordEmail({ kind: "welcome", name, email, role, password: temporaryPassword }));
      } catch (error) {
        await User.deleteOne({ _id: user._id });
        throw error;
      }
    }
  }
  return user;
};

const seed = async () => {
  await connectDB();
  if (!process.env.SUPER_ADMIN_PASSWORD || process.env.SUPER_ADMIN_PASSWORD.length < 8) {
    throw new Error("Set a unique SUPER_ADMIN_PASSWORD of at least 8 characters before seeding");
  }
  const superAdmin = await ensureUser({
    email: process.env.SUPER_ADMIN_EMAIL || "admin@example.com",
    name: "MediLink Super Admin",
    role: "super_admin",
    password: process.env.SUPER_ADMIN_PASSWORD,
  });
  const clinic = await Clinic.findOneAndUpdate(
    { code: "CENTRAL" },
    {
      $setOnInsert: {
        code: "CENTRAL",
        name: process.env.SEED_CLINIC_NAME || "Central Clinic",
        address: "Central District",
        timezone: "Asia/Colombo",
        openingHours: [
          { dayOfWeek: 1, open: "08:00", close: "17:00" },
          { dayOfWeek: 2, open: "08:00", close: "17:00" },
          { dayOfWeek: 3, open: "08:00", close: "17:00" },
          { dayOfWeek: 4, open: "08:00", close: "17:00" },
          { dayOfWeek: 5, open: "08:00", close: "17:00" },
          { dayOfWeek: 6, open: "08:00", close: "13:00" },
        ],
      },
    },
    { returnDocument: "after", upsert: true, setDefaultsOnInsert: true },
  );
  const specializations = {};
  for (const name of ["General Practice", "Cardiology", "Pediatrics"]) {
    specializations[name] = await Specialization.findOneAndUpdate(
      { name },
      { $setOnInsert: { name, description: `${name} services` } },
      { returnDocument: "after", upsert: true, setDefaultsOnInsert: true },
    );
  }
  const adminEmail = process.env.SEED_CLINIC_ADMIN_EMAIL || "clinic.admin@example.com";
  const admin = await ensureUser({
    email: adminEmail, name: "Clinic Administrator", role: "clinic_admin",
    mustChangePassword: true,
  });
  const doctorEmail = process.env.SEED_DOCTOR_EMAIL || "doctor@example.com";
  const doctorUser = await ensureUser({
    email: doctorEmail, name: "Sample Doctor", role: "doctor",
    mustChangePassword: true,
  });
  const receptionistEmail = process.env.SEED_RECEPTION_EMAIL || "reception@example.com";
  const receptionist = await ensureUser({
    email: receptionistEmail, name: "Sample Receptionist", role: "receptionist",
    mustChangePassword: true,
  });
  await Promise.all([
    ClinicStaff.updateOne({ userId: admin._id, clinicId: clinic._id }, { $setOnInsert: { userId: admin._id, clinicId: clinic._id, role: "clinic_admin" } }, { upsert: true }),
    ClinicStaff.updateOne({ userId: doctorUser._id, clinicId: clinic._id }, { $setOnInsert: { userId: doctorUser._id, clinicId: clinic._id, role: "doctor" } }, { upsert: true }),
    ClinicStaff.updateOne({ userId: receptionist._id, clinicId: clinic._id }, { $setOnInsert: { userId: receptionist._id, clinicId: clinic._id, role: "receptionist" } }, { upsert: true }),
  ]);
  const doctor = await Doctor.findOneAndUpdate(
    { userId: doctorUser._id },
    { $setOnInsert: { userId: doctorUser._id, clinicId: clinic._id, specializations: [specializations["General Practice"]._id], consultationTypes: ["in_person"], consultationDurationMinutes: 30 } },
    { returnDocument: "after", upsert: true, setDefaultsOnInsert: true },
  );
  for (const [name, durationMinutes, price] of [["General Consultation", 30, 2500], ["Follow-up Consultation", 20, 1500]]) {
    await Service.findOneAndUpdate(
      { clinicId: clinic._id, name },
      { $setOnInsert: { clinicId: clinic._id, name, durationMinutes, price } },
      { returnDocument: "after", upsert: true, setDefaultsOnInsert: true },
    );
  }
  const defaultSettings = [
    ["cancellationCutoffHours", 24],
    ["reminder24h", true],
    ["reminder2h", true],
  ];
  for (const [key, value] of defaultSettings) {
    await Setting.updateOne({ key, clinicId: null }, { $setOnInsert: { key, value, clinicId: null, updatedBy: superAdmin._id } }, { upsert: true });
  }
  console.info("MediLink seed complete.");
  console.info(`Super admin: ${superAdmin.email} (configure SUPER_ADMIN_PASSWORD before first seed run)`);
  console.info(`Clinic admin: ${admin.email}; doctor: ${doctorUser.email}; receptionist: ${receptionist.email}`);
  console.info(`Clinic: ${clinic.name}; doctor profile: ${doctor._id}`);
};

seed()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    const mongoose = require("mongoose");
    await mongoose.disconnect();
  });
