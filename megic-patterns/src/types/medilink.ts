import type { LucideIcon } from 'lucide-react';

export type Role = 'patient' | 'doctor' | 'reception' | 'clinicAdmin' | 'superAdmin';
export type StaffRole = Exclude<Role, 'patient'>;

export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'noShow';

export type SlotState = 'available' | 'selected' | 'booked' | 'unavailable';

export interface NavItem {
  label: string;
  icon: LucideIcon;
  badge?: number;
}

export interface RoleProfile {
  label: string;
  name: string;
  email: string;
  initials: string;
  workspace: string;
  description: string;
}

export interface Appointment {
  id: string;
  patient: string;
  patientId: string;
  doctor: string;
  specialty: string;
  service: string;
  branch: string;
  date: string;
  time: string;
  status: AppointmentStatus;
}

export interface TimeSlot {
  time: string;
  state: Exclude<SlotState, 'selected'>;
}

export interface SlotGroup {
  label: string;
  slots: TimeSlot[];
}

export type NotificationKind = 'booking' | 'reminder' | 'result' | 'cancellation';

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  time: string;
  unread: boolean;
  link?: string;
  today?: boolean;
}

export interface Kpi {
  label: string;
  value: string;
  delta?: number;
  deltaLabel?: string;
  icon: LucideIcon;
  invertTrend?: boolean;
}

export type ConsultType = 'in-person' | 'online';

export interface BookingIntent {
  doctorId?: string;
  specialization?: string;
  branchId?: string;
  serviceId?: string;
  date?: string;
  time?: string;
  consultType: ConsultType;
}

export interface PatientRecord {
  id: string;
  name: string;
  email: string;
  nic: string;
  mobile: string;
  dob?: string;
  gender?: string;
}

export type DuplicateField = 'email' | 'nic' | 'mobile';

export type ServiceCategory = 'General care' | 'Specialist' | 'Diagnostics' | 'Therapy & wellness';

export interface ServiceItem {
  id: string;
  name: string;
  description: string;
  category: ServiceCategory;
  specialization: string;
  clinics: number;
  price: string;
  icon: LucideIcon;
}

export interface DoctorSlot {
  date: string;
  label: string;
  time: string;
}

export interface PublicDoctor {
  id: string;
  name: string;
  specialization: string;
  branchId: string;
  branch: string;
  photo: string;
  experience: string;
  fee: string;
  consultTypes: ConsultType[];
  nextSlots: DoctorSlot[];
}

export interface BranchDetail {
  id: string;
  name: string;
  shortName: string;
  address: string;
  phone: string;
  email: string;
  hours: {days: string;time: string;}[];
  openNow: boolean;
  mapUrl: string;
  lat: number;
  lng: number;
}

export interface StaffAccount {
  email: string;
  name: string;
  role: string;
  workspace: string;
  temporary: boolean;
}

export interface ConsultationRecord {
  summary: string;
  advice: string[];
  prescriptions: {name: string;dosage: string;duration: string;}[];
  followUp?: string;
}

export interface PatientAppointment {
  id: string;
  doctorId: string;
  doctor: string;
  specialty: string;
  service: string;
  branchId: string;
  branch: string;
  date: string;
  time: string;
  status: AppointmentStatus;
  consultType: ConsultType;
  reason: string;
  notes?: string;
  attachments?: string[];
  fee: string;
  bookedAt: string;
  confirmedAt?: string;
  completedAt?: string;
  cancelledAt?: string;
  cancelReason?: string;
  rescheduledFrom?: string;
  consultation?: ConsultationRecord;
}

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'any';
export type NotifyChannel = 'email' | 'sms';

export interface PatientProfile {
  name: string;
  email: string;
  dob: string;
  gender: string;
  nic: string;
  address: string;
  city: string;
  mobile: string;
  altPhone: string;
  emergencyName: string;
  emergencyPhone: string;
  preferredClinic: string;
  language: string;
  consultType: ConsultType;
  channels: NotifyChannel[];
  timeOfDay: TimeOfDay;
}

export type SupportType = 'Inquiry' | 'Complaint' | 'Feedback' | 'Appointment request';
export type SupportStatus = 'Open' | 'In progress' | 'Resolved' | 'Closed';

export interface SupportRequest {
  ref: string;
  type: SupportType;
  clinic: string;
  subject: string;
  message: string;
  date: string;
  status: SupportStatus;
  appointmentId?: string;
  rating?: number;
}

export interface ChatMessage {
  id: string;
  from: 'patient' | 'staff';
  author: string;
  text: string;
  day: string;
  time: string;
}

export interface Conversation {
  id: string;
  title: string;
  subtitle: string;
  initials: string;
  unread: number;
  messages: ChatMessage[];
}

export interface DoctorProfileDetail {
  qualifications: string[];
  languages: string[];
  bio: string;
  fees: {inPerson: string;online?: string;};
  rating: number;
  reviews: number;
}

export interface RoleDashboard {
  greeting: string;
  subtitle: string;
  cta?: string;
  kpis: Kpi[];
  listTitle: string;
  doctorFilter?: string;
}