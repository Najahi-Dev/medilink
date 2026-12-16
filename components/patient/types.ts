import type { VisitStatus } from "@/components/appointments/visit-status-badge";

// Patient portal data (PT-0 to PT-8), as GET /patient/* returns it.

export type ClinicCard = {
  id: string;
  name: string;
  address: string | null;
  city: string | null;
  phone: string | null;
  timezone: string;
  location: { lat: number; lng: number } | null;
};

export type PatientAppointment = {
  id: string;
  reference: string | null;
  startsAt: string;
  endsAt: string | null;
  status: VisitStatus;
  consultationType: "in_person" | "online";
  doctor: { id: string; name: string } | null;
  clinic: ClinicCard | null;
  service: { id: string; name: string; price: number } | null;
  paid?: boolean;
  reviewed?: boolean;
  cancellationReason?: string | null;
};

export type Home = {
  name: string;
  patientId: string | null;
  completion: { percent: number; missing: string[] };
  upcoming: PatientAppointment[];
  recent: PatientAppointment[];
  notifications: { id: string; title: string; body: string; data: Record<string, string>; createdAt: string }[];
  counts: { unreadMessages: number; openRequests: number; unreadNotifications: number };
  onlinePayments?: boolean;
};

export type Slot = { id: string; startsAt: string; endsAt: string };

export type DoctorHit = {
  id: string;
  name: string;
  qualifications: string | null;
  specializations: string[];
  experienceYears: number | null;
  languages: string[];
  consultationTypes: ("in_person" | "online")[];
  clinic: ClinicCard;
  feeFrom: number | null;
  rating: { average: number; count: number } | null;
  nextSlots: Slot[];
};

export type DoctorSearch = {
  items: DoctorHit[];
  pagination: { page: number; limit: number; total: number; pages: number };
  filters: { clinics: { id: string; name: string; city: string | null }[]; specializations: { id: string; name: string }[]; languages: string[] };
};

export type DoctorService = { id: string; name: string; description: string | null; durationMinutes: number; price: number; consultationTypes: ("in_person" | "online")[] };

export type DoctorProfile = {
  id: string;
  name: string;
  qualifications: string | null;
  registrationNumber: string | null;
  biography: string | null;
  specializations: string[];
  experienceYears: number | null;
  languages: string[];
  consultationTypes: ("in_person" | "online")[];
  durationMinutes: number;
  clinic: ClinicCard & { email: string | null; openingHours: { dayOfWeek: number; open?: string; close?: string; isClosed?: boolean }[] };
  services: DoctorService[];
  rating: { average: number; count: number } | null;
  reviews: { id: string; rating: number; comment: string | null; by: string; createdAt: string }[];
  today: string;
  days: { date: string; open: number }[];
  policy: { cancellationCutoffHours: number; autoConfirm: boolean; onlinePayments: boolean };
};

export type AppointmentDetail = PatientAppointment & {
  reason: string | null;
  bookingSource: string;
  checkedInAt: string | null;
  cancellation: { reason: string | null; requestedBy: string | null } | null;
  rescheduleReason: string | null;
  history: { status: string; at: string; note: string | null; by: string | null }[];
  payments: { id: string; amount: number; currency: string; method: string; status: string; paidAt: string | null; createdAt: string }[];
  paid: boolean;
  payable: boolean;
  review: { rating: number; comment: string | null; createdAt: string } | null;
  canReview: boolean;
  record: VisitRecord | null;
  policy: { cutoffHours: number; canCancel: boolean; canReschedule: boolean; withinCutoff: boolean };
};

export type VisitRecord = {
  diagnosis: string | null;
  notes: string | null;
  prescriptions: { medicine?: string; dosage?: string; frequency?: string; duration?: string; instructions?: string }[];
  followUpAt: string | null;
};

export type RecordRow = VisitRecord & { id: string; appointmentId: string | null; visitAt: string; timezone: string; clinic: string | null; service: string | null; doctor: string };

export type ConversationRow = {
  id: string;
  subject: string | null;
  clinic: { id: string; name: string } | null;
  status: "open" | "closed";
  appointmentId: string | null;
  lastMessage: { body: string; at: string; fromMe: boolean } | null;
  unread: number;
  createdAt: string;
};

export type ThreadMessage = { id: string; body: string; at: string; fromMe: boolean; author: string };

export type TicketRow = { id: string; reference: string | null; subject: string; type: "complaint" | "inquiry" | "feedback"; status: "open" | "in_progress" | "waiting" | "resolved" | "closed"; clinic: string | null; replies: number; updatedAt: string; createdAt: string };

export type TicketDetail = Omit<TicketRow, "clinic" | "replies" | "updatedAt"> & {
  description: string;
  clinic: { id: string; name: string } | null;
  feedback: { rating: number; comment: string | null } | null;
  resolvedAt: string | null;
  messages: ThreadMessage[];
};

export type ClinicOption = { id: string; name: string; city: string | null; booked: boolean };

export const REQUEST_TYPE: Record<TicketRow["type"], string> = { inquiry: "Question", complaint: "Complaint", feedback: "Feedback" };
export const REQUEST_STATUS: Record<TicketRow["status"], string> = { open: "Sent", in_progress: "Being looked at", waiting: "Waiting for you", resolved: "Resolved", closed: "Closed" };

/** "https://www.google.com/maps/..." for directions to a clinic (pin if set, else the address). */
export function directionsUrl(clinic: Pick<ClinicCard, "name" | "address" | "city" | "location">) {
  const dest = clinic.location ? `${clinic.location.lat},${clinic.location.lng}` : [clinic.name, clinic.address, clinic.city].filter(Boolean).join(", ");
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
}
