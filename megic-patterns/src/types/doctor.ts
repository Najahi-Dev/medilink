import type { AppointmentStatus, ConsultType } from './medilink';

export interface StatusEvent {
  label: string;
  status: AppointmentStatus | 'booked' | 'rescheduled';
  at: string;
  by: string;
  note?: string;
}

export interface PrescriptionRow {
  id: string;
  medicine: string;
  dose: string;
  frequency: string;
  duration: string;
}

export interface DoctorConsultation {
  findings: string;
  advice: string;
  prescriptions: PrescriptionRow[];
  tests: string[];
  followUp: boolean;
  followUpDate: string | null;
  visibleToPatient: boolean;
  updatedAt: string;
  submitted: boolean;
}

export interface DoctorAppointment {
  id: string;
  patientId: string;
  date: string;
  time: string;
  duration: number;
  type: ConsultType;
  service: string;
  reason: string;
  notes?: string;
  attachments?: string[];
  status: AppointmentStatus;
  history: StatusEvent[];
  consultation?: DoctorConsultation;
}

export interface DoctorPatient {
  id: string;
  name: string;
  age: number;
  gender: string;
  phone: string;
  email: string;
  bloodGroup?: string;
  allergies: string[];
  conditions: string[];
  visits: number;
}

export interface PreviousNote {
  id: string;
  patientId: string;
  date: string;
  doctor: string;
  title: string;
  summary: string;
  medicines: string[];
}

export type ActivityKind = 'booked' | 'rescheduled' | 'cancelled' | 'confirmed';

export interface DoctorActivity {
  id: string;
  kind: ActivityKind;
  patient: string;
  text: string;
  time: string;
  appointmentId: string;
}

export type ScheduleType = 'in-person' | 'online' | 'both';

export interface WeeklyDay {
  day: string;
  enabled: boolean;
  start: string;
  end: string;
  breakStart: string;
  breakEnd: string;
  slot: number;
  type: ScheduleType;
  clinic: string;
}

export interface BlockedPeriod {
  id: string;
  from: string;
  to: string;
  allDay: boolean;
  startTime: string;
  endTime: string;
  reason: string;
  note?: string;
}

export interface DoctorAccount {
  name: string;
  initials: string;
  specialty: string;
  registration: string;
  email: string;
  phone: string;
  clinic: string;
  photo: string;
  languages: string[];
  qualifications: string[];
  bio: string;
  fees: {inPerson: string;online: string;};
  prefs: {newBooking: boolean;cancellations: boolean;dailySummary: boolean;sms: boolean;};
}