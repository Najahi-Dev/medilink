// Sample doctors with weekly hours and bookable times, for trying MediLink end to end.
// Safe to run again: doctors are matched by email and updated, and slot generation skips times
// that already exist. Usage: npm run seed:doctors   (add --dry-run to only print the plan)
//
// Every sample doctor signs in with the password below and an @medilink.test email (a reserved
// domain, so no real inbox is ever emailed). Notifications go in the app only.
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });

const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const { User, Clinic, ClinicStaff, Specialization, Doctor, DoctorAvailability, Service } = require("../models");
const { ensureRollingSlotsForDoctor } = require("../services/slotService");

const PASSWORD = "Doctor#2026";
const MON = 1, TUE = 2, WED = 3, THU = 4, FRI = 5, SAT = 6;

// Weekly sessions must sit inside each clinic's opening hours (Central: Mon-Fri 08:00-17:00,
// Sat 08:00-13:00; Eastern: Mon-Sat 08:00-20:00) or no times are generated.
const DOCTORS = [
  {
    clinic: "Central Clinic", name: "Dr Nimal Jayawardena", email: "nimal.jayawardena@medilink.test",
    specialty: "General Practice", qualifications: "MBBS (Colombo)", registrationNumber: "SLMC 21458", experienceYears: 14,
    languages: ["Sinhala", "English"], types: ["in_person", "online"], minutes: 30,
    biography: "Family doctor for adults and children: check-ups, fevers, blood pressure and diabetes care.",
    sessions: [[MON, "08:00", "12:00"], [TUE, "08:00", "12:00"], [WED, "08:00", "12:00"], [THU, "08:00", "12:00"], [FRI, "08:00", "12:00"]],
  },
  {
    clinic: "Central Clinic", name: "Dr Shalini Fernando", email: "shalini.fernando@medilink.test",
    specialty: "Cardiology", qualifications: "MBBS, MD (Medicine), MRCP (UK)", registrationNumber: "SLMC 17302", experienceYears: 18,
    languages: ["Sinhala", "English"], types: ["in_person"], minutes: 30,
    biography: "Consultant cardiologist: chest pain, palpitations, high blood pressure and heart check-ups.",
    sessions: [[MON, "13:00", "17:00"], [WED, "13:00", "17:00"], [FRI, "13:00", "17:00"]],
  },
  {
    clinic: "Central Clinic", name: "Dr Ruwan Wickramasinghe", email: "ruwan.wickramasinghe@medilink.test",
    specialty: "Pediatrics", qualifications: "MBBS, DCH, MD (Paediatrics)", registrationNumber: "SLMC 19870", experienceYears: 11,
    languages: ["Sinhala", "English", "Tamil"], types: ["in_person", "online"], minutes: 20,
    biography: "Children's doctor from newborns to teenagers: growth, vaccinations, coughs, colds and allergies.",
    sessions: [[TUE, "13:00", "17:00"], [THU, "13:00", "17:00"], [SAT, "08:00", "12:00"]],
  },
  {
    clinic: "Eastern Clinic", name: "Dr Fathima Rizwan", email: "fathima.rizwan@medilink.test",
    specialty: "General Practice", qualifications: "MBBS (Peradeniya)", registrationNumber: "SLMC 23015", experienceYears: 8,
    languages: ["Tamil", "English", "Sinhala"], types: ["in_person", "online"], minutes: 20,
    biography: "General practitioner with evening sessions for working patients and video visits.",
    sessions: [[MON, "16:00", "20:00"], [TUE, "16:00", "20:00"], [WED, "16:00", "20:00"], [THU, "16:00", "20:00"], [FRI, "16:00", "20:00"]],
  },
  {
    clinic: "Eastern Clinic", name: "Dr Kumar Selvarajah", email: "kumar.selvarajah@medilink.test",
    specialty: "Pediatrics", qualifications: "MBBS, MD (Paediatrics)", registrationNumber: "SLMC 15544", experienceYears: 20,
    languages: ["Tamil", "English"], types: ["in_person"], minutes: 30,
    biography: "Senior paediatrician: child development, asthma and long-term conditions.",
    sessions: [[MON, "09:00", "13:00"], [WED, "09:00", "13:00"], [SAT, "09:00", "13:00"]],
  },
];

// Eastern Clinic has no services yet, so its doctors would show no fee. Add two if missing.
const SERVICES = [
  { clinic: "Eastern Clinic", name: "General Consultation", durationMinutes: 20, price: 2000 },
  { clinic: "Eastern Clinic", name: "Child Health Check", durationMinutes: 30, price: 2500 },
];

const dryRun = process.argv.includes("--dry-run");

(async () => {
  await mongoose.connect(process.env.DB_MODE === "atlas" ? process.env.MONGO_ATLAS_URI : process.env.MONGO_LOCAL_URI);
  const hash = await bcrypt.hash(PASSWORD, 12);

  for (const s of SERVICES) {
    const clinic = await Clinic.findOne({ name: s.clinic, isActive: true });
    if (!clinic) continue;
    const exists = await Service.exists({ clinicId: clinic._id, name: s.name });
    console.log(`${exists ? "keep   " : "add    "} service ${s.name} at ${s.clinic}`);
    if (!exists && !dryRun) await Service.create({ clinicId: clinic._id, name: s.name, durationMinutes: s.durationMinutes, price: s.price, isActive: true });
  }

  for (const d of DOCTORS) {
    const clinic = await Clinic.findOne({ name: d.clinic, isActive: true }).lean();
    if (!clinic) {
      console.log(`skip   ${d.name}: ${d.clinic} not found or inactive`);
      continue;
    }
    const spec = await Specialization.findOne({ name: d.specialty });
    if (dryRun) {
      console.log(`plan   ${d.name} at ${d.clinic}: ${d.sessions.map(([day, a, b]) => `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][day]} ${a}-${b}`).join(", ")}`);
      continue;
    }
    let user = await User.findOne({ email: d.email });
    if (!user) {
      user = await User.create({
        role: "doctor", name: d.name, email: d.email, passwordHash: hash, mustChangePassword: false,
        clinicIds: [clinic._id], notificationPreferences: { inApp: true, email: false, sms: false },
      });
    }
    await ClinicStaff.updateOne({ userId: user._id, clinicId: clinic._id }, { $set: { role: "doctor", isActive: true } }, { upsert: true });
    const doctor = await Doctor.findOneAndUpdate(
      { userId: user._id },
      {
        $set: {
          clinicId: clinic._id, specializations: spec ? [spec._id] : [], consultationTypes: d.types, consultationDurationMinutes: d.minutes,
          qualifications: d.qualifications, registrationNumber: d.registrationNumber, experienceYears: d.experienceYears,
          languages: d.languages, biography: d.biography, isActive: true,
        },
      },
      { upsert: true, returnDocument: "after" },
    ).lean();
    // Replace the weekly rules with the sample sessions (time off is left alone).
    await DoctorAvailability.deleteMany({ doctorId: doctor._id, type: "weekly" });
    await DoctorAvailability.create(d.sessions.map(([dayOfWeek, startTime, endTime]) => ({ doctorId: doctor._id, clinicId: clinic._id, type: "weekly", dayOfWeek, startTime, endTime, isActive: true })));
    const created = await ensureRollingSlotsForDoctor(doctor, clinic);
    console.log(`ready  ${d.name} at ${d.clinic}: ${created} new bookable times`);
  }

  if (!dryRun) console.log(`\nSign in as any sample doctor with their email and the password ${PASSWORD}`);
  await mongoose.disconnect();
})().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect();
  process.exit(1);
});
