// Domain types shared by the UI, the mock data layer and (later) the MongoDB schemas.
// Dates travel as ISO-8601 strings so the same shapes work over JSON and in Server Components.

export type ID = string;
export type ISODate = string;

// ---------- Users & roles ----------

export const ROLES = ["patient", "doctor", "reception", "clinic_admin", "super_admin"] as const;
export type Role = (typeof ROLES)[number];

export type MfaMethod = "email" | "sms" | "authenticator";

export type UserStatus = "active" | "pending_verification" | "deactivated";

export type User = {
  id: ID;
  role: Role;
  name: string;
  email: string;
  phone?: string;
  nic?: string;
  status: UserStatus;
  /** Clinic the account belongs to. Patients and super admins have none. */
  clinicId?: ID;
  mfaMethod: MfaMethod;
  /** Doctors and staff get a temporary password and must change it on first login. */
  mustChangePassword: boolean;
  createdAt: ISODate;
};

/** The subset of a user that is safe to send to the browser. */
export type SessionUser = Pick<User, "id" | "role" | "name" | "email" | "clinicId" | "mustChangePassword"> & {
  /** Clinic staff only: the clinic they work at now (from /auth/me). */
  clinic?: { id: string; name: string; code: string; isActive: boolean } | null;
  /** Changes when the profile photo does (null: no photo). See lib/avatar.ts. */
  avatarVersion?: string | null;
};

// ---------- Clinics & services ----------

export type OpeningHours = { day: 0 | 1 | 2 | 3 | 4 | 5 | 6; open: string; close: string }[];

export type Clinic = {
  id: ID;
  name: string;
  address: string;
  phone: string;
  openingHours: OpeningHours;
  active: boolean;
};

export type ConsultationType = "clinic" | "video";

export type Service = {
  id: ID;
  clinicId: ID;
  name: string;
  durationMin: number;
  fee: number;
};

// ---------- Doctors & availability ----------

export type DoctorProfile = {
  id: ID;
  userId: ID;
  clinicId: ID;
  name: string;
  credentials: string;
  specialization: string;
  yearsExperience: number;
  rating: number;
  reviews: number;
  languages: string[];
  consultationTypes: ConsultationType[];
  fee: number;
  active: boolean;
};

export type WorkingHours = { day: 0 | 1 | 2 | 3 | 4 | 5 | 6; start: string; end: string };

export type BlockedTime = {
  id: ID;
  doctorId: ID;
  startsAt: ISODate;
  endsAt: ISODate;
  reason: "leave" | "blocked";
  note?: string;
};

export type Availability = {
  doctorId: ID;
  slotMinutes: number;
  workingHours: WorkingHours[];
  blocked: BlockedTime[];
};

// ---------- Patients ----------

export type ContactPreference = "sms" | "whatsapp" | "email";

export type PatientProfile = {
  id: ID;
  userId?: ID;
  name: string;
  email?: string;
  phone: string;
  nic?: string;
  dateOfBirth?: ISODate;
  contactPreferences: ContactPreference[];
  /** Set when reception registered the patient at a clinic. */
  registeredAtClinicId?: ID;
};

// ---------- Appointments ----------

export const APPOINTMENT_STATUSES = [
  "booked",
  "confirmed",
  "arrived",
  "completed",
  "no_show",
  "cancelled",
] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export type BookingChannel = "online" | "walk_in" | "phone";

export type PaymentStatus = "unpaid" | "paid" | "refunded";

export type AppointmentChange = {
  at: ISODate;
  byUserId: ID;
  type: "created" | "status" | "rescheduled" | "cancelled" | "notes";
  from?: string;
  to?: string;
};

export type Appointment = {
  id: ID;
  /** Human-friendly booking reference, e.g. APT-8492-X. */
  reference: string;
  clinicId: ID;
  doctorId: ID;
  patientId: ID;
  serviceId?: ID;
  consultationType: ConsultationType;
  startsAt: ISODate;
  durationMin: number;
  status: AppointmentStatus;
  channel: BookingChannel;
  reason?: string;
  payment: PaymentStatus;
  consultationNotes?: string;
  cancelReason?: string;
  history: AppointmentChange[];
};

// ---------- Support tickets & chat ----------

export type TicketType = "feedback" | "complaint" | "inquiry";
export type TicketStatus = "open" | "in_progress" | "resolved" | "closed";

export type Ticket = {
  id: ID;
  reference: string;
  clinicId: ID;
  patientId: ID;
  type: TicketType;
  subject: string;
  status: TicketStatus;
  createdAt: ISODate;
  updatedAt: ISODate;
};

export type ChatThreadKind = "ticket" | "patient_staff" | "staff_admin";

export type ChatThread = {
  id: ID;
  kind: ChatThreadKind;
  clinicId: ID;
  /** Present when kind === "ticket"; chat is read-only once the ticket is closed. */
  ticketId?: ID;
  participantIds: ID[];
  lastMessageAt: ISODate;
};

export type Message = {
  id: ID;
  threadId: ID;
  senderId: ID;
  body: string;
  sentAt: ISODate;
  readBy: ID[];
};

// ---------- Notifications ----------

export type NotificationType =
  | "booking_confirmed"
  | "rescheduled"
  | "cancelled"
  | "reminder"
  | "schedule_conflict"
  | "ticket_update"
  | "new_booking";

export type Notification = {
  id: ID;
  userId: ID;
  type: NotificationType;
  title: string;
  body: string;
  createdAt: ISODate;
  read: boolean;
  appointmentId?: ID;
  ticketId?: ID;
};

// ---------- Audit ----------

export type AuditLog = {
  id: ID;
  at: ISODate;
  actorId: ID;
  actorRole: Role;
  action: string;
  target?: string;
  clinicId?: ID;
  ip: string;
};
