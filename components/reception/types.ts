import type { VisitStatus } from "@/components/appointments/visit-status-badge";
import type { AppointmentPayment } from "@/components/clinic/appointments/types";

// Reception desk (RC) data, as the /clinic/board, /clinic/booking-options and /clinic/slots/next
// endpoints return it.

export type BoardAppointment = {
  id: string;
  startsAt: string;
  endsAt: string | null;
  status: VisitStatus;
  consultationType: "in_person" | "online";
  bookingSource: "online" | "reception" | "phone" | "walk_in";
  checkedInAt: string | null;
  patient: { id: string; name: string; patientId: string | null } | null;
  service: { name: string; price?: number } | null;
  doctorId: string;
  doctorName?: string;
  payment?: AppointmentPayment;
  requiresPayment?: boolean;
};

export type BoardDoctor = {
  id: string;
  name: string;
  sessions: { startTime: string; endTime: string }[];
  timeOff: { type: "leave" | "block"; startAt: string; endAt: string; reason: string | null }[];
  appointments: BoardAppointment[];
};

export type Board = {
  date: string;
  today: string;
  timezone: string;
  clinic: { closed: boolean; closureReason: string | null; hours: { open: string; close: string } | null };
  counts: { booked: number; waiting: number; arrived: number; withDoctor: number; completed: number; noShow: number; cancelled: number };
  unpaid?: BoardAppointment[];
  doctors: BoardDoctor[];
  unassigned: BoardAppointment[];
};

export type BookingOptions = {
  timezone: string;
  today: string;
  currency: string;
  services: { id: string; name: string; durationMinutes: number; price: number; consultationTypes: ("in_person" | "online")[] }[];
  doctors: { id: string; name: string; specializations: string[]; consultationTypes: ("in_person" | "online")[]; serviceIds: string[] }[];
};

export type FreeSlot = { id: string; startsAt: string; endsAt: string; doctor: { id: string; name: string } };

/** A patient as /patients/search and /clinic/patients/:id return the basics. */
export type PatientHit = {
  _id?: string;
  id?: string;
  name: string;
  patientId?: string | null;
  mobile?: string | null;
  email?: string | null;
  nic?: string | null;
  dateOfBirth?: string | null;
};
