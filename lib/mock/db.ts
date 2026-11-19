import "server-only";
import { io } from "next/cache";
import type {
  Appointment,
  AppointmentStatus,
  Clinic,
  DoctorProfile,
  Notification,
  PatientProfile,
  Service,
  Ticket,
  User,
} from "@/lib/types";

// In-memory mock database. It stands in for MongoDB until the backend exists: the service
// layer (lib/services/*) is the only code that reads it, so swapping it out touches nothing else.
// Seeded lazily on first use, relative to the current time, so "today" always has appointments.


// Sign-in now goes through the backend; these users only own the mock dashboard data.
export type StoredUser = User;

export type MockDb = {
  users: StoredUser[];
  clinics: Clinic[];
  services: Service[];
  doctors: DoctorProfile[];
  patients: PatientProfile[];
  appointments: Appointment[];
  tickets: Ticket[];
  notifications: Notification[];
};

const g = globalThis as typeof globalThis & { __mlDb?: Promise<MockDb> };

export async function getDb(): Promise<MockDb> {
  // The sample data is built relative to "now". io() tells Next.js (Cache Components) that this
  // needs a real request, so the clock is never read while prerendering.
  await io();
  return (g.__mlDb ??= seed(Date.now()));
}

const WEEKDAYS = [1, 2, 3, 4, 5, 6] as const;

async function seed(now: number): Promise<MockDb> {
  const created = new Date(now - 90 * 864e5).toISOString();

  const clinics: Clinic[] = [
    {
      id: "cl-colombo",
      name: "MediLink Colombo",
      address: "24 Galle Road, Colombo 03",
      phone: "+94 11 234 5678",
      openingHours: WEEKDAYS.map((day) => ({ day, open: "08:00", close: "20:00" })),
      active: true,
    },
    {
      id: "cl-kandy",
      name: "MediLink Kandy",
      address: "8 Peradeniya Road, Kandy",
      phone: "+94 81 222 3344",
      openingHours: WEEKDAYS.map((day) => ({ day, open: "08:00", close: "18:00" })),
      active: true,
    },
  ];

  const services: Service[] = [
    { id: "sv-gp", clinicId: "cl-colombo", name: "General consultation", durationMin: 30, fee: 2500 },
    { id: "sv-cardio", clinicId: "cl-colombo", name: "Cardiology consultation", durationMin: 30, fee: 4500 },
    { id: "sv-derm", clinicId: "cl-kandy", name: "Dermatology consultation", durationMin: 30, fee: 4000 },
  ];

  const u = (
    id: string,
    role: User["role"],
    name: string,
    email: string,
    extra: Partial<User> = {},
  ): StoredUser => ({
    id,
    role,
    name,
    email,
    status: "active",
    mfaMethod: "email",
    mustChangePassword: false,
    createdAt: created,
    ...extra,
  });

  const users: StoredUser[] = [
    u("u-super", "super_admin", "Nimal Perera", "super@medilink.test", { mfaMethod: "authenticator" }),
    u("u-admin-col", "clinic_admin", "Shalini Fernando", "admin@medilink.test", { clinicId: "cl-colombo" }),
    u("u-rec-col", "reception", "Kasun Silva", "reception@medilink.test", { clinicId: "cl-colombo" }),
    u("u-doc-reyes", "doctor", "Dr. Elena Reyes", "doctor@medilink.test", { clinicId: "cl-colombo" }),
    u("u-doc-jay", "doctor", "Dr. Ravi Jayasuriya", "ravi@medilink.test", { clinicId: "cl-colombo" }),
    u("u-doc-wick", "doctor", "Dr. Amaya Wickrama", "amaya@medilink.test", { clinicId: "cl-kandy" }),
    u("u-pat-1", "patient", "Dilani Rajapaksha", "patient@medilink.test", { phone: "+94771234567" }),
    u("u-pat-2", "patient", "Tharindu Bandara", "tharindu@medilink.test", { phone: "+94779876543" }),
  ];

  const doctors: DoctorProfile[] = [
    {
      id: "dr-reyes",
      userId: "u-doc-reyes",
      clinicId: "cl-colombo",
      name: "Dr. Elena Reyes",
      credentials: "MBBS, MD",
      specialization: "Cardiology",
      yearsExperience: 12,
      rating: 4.9,
      reviews: 128,
      languages: ["English", "Sinhala"],
      consultationTypes: ["clinic", "video"],
      fee: 4500,
      active: true,
    },
    {
      id: "dr-jay",
      userId: "u-doc-jay",
      clinicId: "cl-colombo",
      name: "Dr. Ravi Jayasuriya",
      credentials: "MBBS",
      specialization: "General practice",
      yearsExperience: 8,
      rating: 4.7,
      reviews: 86,
      languages: ["English", "Sinhala", "Tamil"],
      consultationTypes: ["clinic"],
      fee: 2500,
      active: true,
    },
    {
      id: "dr-wick",
      userId: "u-doc-wick",
      clinicId: "cl-kandy",
      name: "Dr. Amaya Wickrama",
      credentials: "MBBS, MD (Derm)",
      specialization: "Dermatology",
      yearsExperience: 10,
      rating: 4.8,
      reviews: 64,
      languages: ["English", "Sinhala"],
      consultationTypes: ["clinic", "video"],
      fee: 4000,
      active: true,
    },
  ];

  const patients: PatientProfile[] = [
    {
      id: "pt-1",
      userId: "u-pat-1",
      name: "Dilani Rajapaksha",
      email: "patient@medilink.test",
      phone: "+94771234567",
      contactPreferences: ["sms", "email"],
    },
    {
      id: "pt-2",
      userId: "u-pat-2",
      name: "Tharindu Bandara",
      email: "tharindu@medilink.test",
      phone: "+94779876543",
      contactPreferences: ["whatsapp"],
    },
    {
      id: "pt-3",
      name: "Malini Gunawardena",
      phone: "+94712223344",
      contactPreferences: ["sms"],
      registeredAtClinicId: "cl-colombo",
    },
  ];

  // Appointments spread from 10 days ago to 10 days ahead, at whole half-hours.
  const at = (dayOffset: number, hour: number, minute = 0) => {
    const d = new Date(now);
    d.setDate(d.getDate() + dayOffset);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  };

  let n = 0;
  const appt = (
    doctorId: string,
    patientId: string,
    startsAt: string,
    status: AppointmentStatus,
    extra: Partial<Appointment> = {},
  ): Appointment => {
    const doc = doctors.find((d) => d.id === doctorId)!;
    n += 1;
    return {
      id: `ap-${n}`,
      reference: `APT-${String(4800 + n * 37).slice(-4)}-${String.fromCharCode(65 + (n % 26))}`,
      clinicId: doc.clinicId,
      doctorId,
      patientId,
      consultationType: "clinic",
      startsAt,
      durationMin: 30,
      status,
      channel: "online",
      payment: status === "completed" ? "paid" : "unpaid",
      history: [{ at: created, byUserId: "system", type: "created" }],
      ...extra,
    };
  };

  const appointments: Appointment[] = [
    appt("dr-reyes", "pt-1", at(-10, 9), "completed", { reason: "Routine checkup", consultationNotes: "BP normal. Review in 3 months." }),
    appt("dr-jay", "pt-1", at(-4, 11, 30), "cancelled", { cancelReason: "Patient unavailable" }),
    appt("dr-reyes", "pt-2", at(-2, 14), "no_show"),
    appt("dr-reyes", "pt-3", at(0, 9), "arrived", { channel: "walk_in" }),
    appt("dr-reyes", "pt-1", at(0, 10, 30), "confirmed", { reason: "Follow-up" }),
    appt("dr-reyes", "pt-2", at(0, 15), "booked", { consultationType: "video" }),
    appt("dr-jay", "pt-3", at(0, 16, 30), "confirmed", { channel: "phone" }),
    appt("dr-jay", "pt-2", at(1, 9, 30), "booked"),
    appt("dr-reyes", "pt-1", at(3, 11), "confirmed", { consultationType: "video", reason: "Test results" }),
    appt("dr-wick", "pt-2", at(5, 10), "booked"),
    appt("dr-jay", "pt-1", at(10, 17), "booked", { reason: "Prescription refill" }),
  ];

  const tickets: Ticket[] = [
    {
      id: "tk-1",
      reference: "TCK-1042",
      clinicId: "cl-colombo",
      patientId: "pt-1",
      type: "inquiry",
      subject: "Can I bring my lab reports to the video visit?",
      status: "in_progress",
      createdAt: at(-1, 13),
      updatedAt: at(-1, 15),
    },
    {
      id: "tk-2",
      reference: "TCK-1038",
      clinicId: "cl-colombo",
      patientId: "pt-2",
      type: "complaint",
      subject: "Waited 40 minutes past my appointment time",
      status: "open",
      createdAt: at(-2, 16),
      updatedAt: at(-2, 16),
    },
  ];

  const notifications: Notification[] = [
    {
      id: "nt-1",
      userId: "u-pat-1",
      type: "reminder",
      title: "Appointment today",
      body: "Your visit with Dr. Elena Reyes at MediLink Colombo is today.",
      createdAt: at(0, 7),
      read: false,
      appointmentId: "ap-5",
    },
    {
      id: "nt-2",
      userId: "u-pat-1",
      type: "ticket_update",
      title: "Reply to your inquiry",
      body: "The clinic replied to TCK-1042.",
      createdAt: at(-1, 15),
      read: false,
      ticketId: "tk-1",
    },
    {
      id: "nt-3",
      userId: "u-doc-reyes",
      type: "new_booking",
      title: "New booking",
      body: "A patient booked a video visit for today.",
      createdAt: at(-1, 18),
      read: false,
      appointmentId: "ap-6",
    },
  ];

  return { users, clinics, services, doctors, patients, appointments, tickets, notifications };
}
