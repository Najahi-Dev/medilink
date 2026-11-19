import type { VisitStatus } from "@/components/appointments/visit-status-badge";

// Clinic appointments (CA-6, screen C10), as GET /clinic/appointments(/:id) returns them.

export type AppointmentRow = {
  id: string;
  bookingReference: string | null;
  startsAt: string;
  endsAt: string | null;
  status: VisitStatus;
  consultationType: "in_person" | "online";
  bookingSource: "online" | "reception" | "phone" | "walk_in";
  checkedInAt: string | null;
  reason: string | null;
  patient: { id: string; name: string; patientId: string | null; mobile: string | null; email?: string | null } | null;
  doctor: { id: string; name: string } | null;
  service: { id: string; name: string; price: number } | null;
  cancellation: { reason: string | null; requestedBy: "patient" | "doctor" | "clinic" | null } | null;
  /** On list rows: the settled state of this appointment's payments. */
  payment?: AppointmentPayment;
  createdAt: string;
};

export type PaymentState = "paid" | "unpaid" | "refunded";
export type AppointmentPayment = { status: PaymentState; amount: number | null; currency: string | null; method: "cash" | "card" | "gateway" | null; paidAt: string | null };

export type AppointmentsResponse = {
  items: AppointmentRow[];
  pagination: { page: number; limit: number; total: number; pages: number };
  range: { from: string; to: string; today: string; timezone: string };
  counts: Partial<Record<VisitStatus, number>>;
  filters: { doctors: { id: string; name: string; isActive: boolean }[]; services: { id: string; name: string; isActive: boolean }[] };
};

export type AppointmentDetail = AppointmentRow & {
  rescheduleReason: string | null;
  bookedBy: { name: string; role: string } | null;
  history: { status: string; at: string; note: string | null; by: { name: string; role: string } | null }[];
  payments: { id: string; amount: number; currency: string; method: string; status: string; paidAt: string | null; createdAt: string }[];
};

export const SOURCE_LABEL: Record<AppointmentRow["bookingSource"], string> = { online: "Online", reception: "Reception", phone: "Phone", walk_in: "Walk-in" };
export const PAYMENT_LABEL: Record<PaymentState, string> = { paid: "Paid", unpaid: "Not paid", refunded: "Refunded" };
export const PAYMENT_METHOD_LABEL: Record<NonNullable<AppointmentPayment["method"]>, string> = { cash: "Cash", card: "Card", gateway: "Online" };
export const REQUESTED_BY: Record<string, string> = { patient: "Patient", doctor: "Doctor", clinic: "Clinic" };
