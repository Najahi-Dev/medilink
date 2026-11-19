import type { VisitStatus } from "@/components/appointments/visit-status-badge";

// What GET /scan/:code returns for each role.

export type ScannedAppointment = {
  id: string;
  reference: string | null;
  startsAt: string;
  endsAt: string | null;
  status: VisitStatus;
  consultationType: "in_person" | "online";
  bookingSource: "online" | "reception" | "phone" | "walk_in";
  checkedInAt: string | null;
  reason: string | null;
  doctor: { id: string; name: string } | null;
  service: { id: string; name: string; price: number } | null;
};

type PatientBasics = { id: string; name: string; patientId: string | null; age: number | null; gender: string | null; medicalNotes: string | null };

export type DeskScan = {
  kind: "desk";
  timezone: string;
  today: string;
  clinic: string | null;
  appointment: ScannedAppointment & { isToday: boolean };
  patient: (PatientBasics & {
    email: string | null;
    mobile: string | null;
    nic: string | null;
    dateOfBirth: string | null;
    address: string | null;
    emergencyContact: { name: string | null; phone: string | null } | null;
    isActive: boolean;
  }) | null;
  payments: { id: string; amount: number; currency: string; method: string; status: string; paidAt: string | null }[];
  paid: boolean;
  upcoming: { id: string; startsAt: string; doctor: string }[];
};

export type DoctorScan = {
  kind: "doctor";
  timezone: string;
  isMine: boolean;
  appointment: ScannedAppointment;
  patient: PatientBasics;
  records: {
    id: string;
    visitAt: string;
    timezone: string;
    clinic: string | null;
    service: string | null;
    doctor: string;
    diagnosis: string | null;
    notes: string | null;
    prescriptions: { medicine?: string; dosage?: string; frequency?: string; duration?: string; instructions?: string }[];
    followUpAt: string | null;
  }[];
  visits: { id: string; startsAt: string; status: VisitStatus; doctor: string; service: string | null; reason: string | null }[];
};

export const GENDER: Record<string, string> = { female: "Female", male: "Male", other: "Other", prefer_not_to_say: "Not stated" };
