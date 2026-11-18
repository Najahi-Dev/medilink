import type { VisitStatus } from "@/components/appointments/visit-status-badge";

// Patients of the clinic admin's clinic (CA-7, screen C6), as GET /clinic/patients(/:id) returns them.

export type PatientRow = {
  id: string;
  name: string;
  patientId: string | null;
  mobile: string | null;
  email: string | null;
  isActive: boolean;
  isProfileComplete: boolean;
  visits: number;
  missed: number;
  lastVisit: string | null;
  nextVisit: string | null;
  createdAt: string;
};

export type PatientsResponse = {
  items: PatientRow[];
  pagination: { page: number; limit: number; total: number; pages: number };
  counts: { all: number; active: number; inactive: number };
  timezone: string;
};

export type PatientDetail = {
  id: string;
  name: string;
  patientId: string | null;
  mobile: string | null;
  email: string | null;
  nic: string | null;
  nicMasked: string | null;
  dateOfBirth: string | null;
  isActive: boolean;
  isProfileComplete: boolean;
  notificationPreferences: { email: boolean; sms: boolean; inApp: boolean };
  createdAt: string;
  lastLoginAt: string | null;
  timezone: string;
  stats: { visits: number; missed: number; lastVisit: string | null; nextVisit: string | null; total: number };
  appointments: {
    id: string;
    startsAt: string;
    status: VisitStatus;
    consultationType: "in_person" | "online";
    bookingSource: string;
    doctor: { name: string } | null;
    service: { name: string } | null;
    cancellationReason: string | null;
  }[];
  requests: { id: string; subject: string; status: string; createdAt: string; updatedAt: string }[];
  payments: { id: string; appointmentId: string; amount: number; currency: string; method: string; status: string; paidAt: string | null; createdAt: string }[];
};
