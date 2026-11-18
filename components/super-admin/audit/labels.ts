// Plain-language names for audit actions (screen S7). Unknown actions fall back to a readable
// version of the code, so new backend events still show sensibly.
import type { BackendRole } from "@/components/super-admin/users/types";

const ACTIONS: Record<string, string> = {
  "auth.login.failed": "Sign-in failed",
  "auth.login.inactive": "Sign-in to a deactivated account",
  "auth.mfa.login": "Signed in with two-step code",
  "auth.mfa.enabled": "Two-step sign-in turned on",
  "auth.mfa.backup_codes.regenerated": "Backup codes regenerated",
  "auth.otp.failed": "Wrong one-time code",
  "auth.otp.exhausted": "Too many wrong codes",
  "auth.patient.otp_sent": "One-time code sent",
  "auth.password.changed": "Password changed",
  "auth.password.reset": "Password reset by link",
  "auth.password.reset_requested": "Password reset requested",
  "auth.permission.denied": "Action refused (no permission)",
  "auth.refresh.reuse_detected": "Stolen sign-in token blocked",
  "auth.session.revoked": "Signed out one device",
  "auth.sessions.revoked": "Signed out all devices",
  "appointment.booked": "Appointment booked",
  "appointment.cancelled": "Appointment cancelled",
  "appointment.rescheduled": "Appointment rescheduled",
  "clinic.created": "Clinic added",
  "clinic.updated": "Clinic edited",
  "clinic.deactivated": "Clinic deactivated",
  "clinic.reactivated": "Clinic reactivated",
  "clinic_admin.reassigned": "Clinic admin moved to another clinic",
  "clinic_staff.updated": "Clinic staff edited",
  "doctor.updated": "Doctor edited",
  "doctor.deactivated": "Doctor deactivated",
  "doctor.reactivated": "Doctor reactivated",
  "patient.register": "Patient registered",
  "patient.updated": "Patient edited",
  "patient.profile.updated": "Patient updated their profile",
  "patient.contact.updated": "Patient contact changed",
  "patient.deactivated": "Patient deactivated",
  "patient.reactivated": "Patient reactivated",
  "patient.patient_id.recovered": "Patient ID recovered",
  "patient.patient_id.resent": "Patient ID re-sent",
  "patient.patient_id.resend_requested": "Patient ID re-send requested",
  "patient.patient_id.resend_failed": "Patient ID re-send failed",
  "payment.created": "Payment recorded",
  "payment.payhere.checkout": "Online payment started",
  "payment.payhere.mismatch": "Online payment didn't match",
  "review.created": "Review posted",
  "roles.permissions.updated": "Role permissions changed",
  "service.created": "Service added",
  "service.updated": "Service edited",
  "service.deactivated": "Service deactivated",
  "service.reactivated": "Service reactivated",
  "settings.changed": "Setting changed",
  "settings.tab.saved": "System settings saved",
  "settings.tab.reset": "System settings reset",
  "settings.maintenance.enabled": "Maintenance mode turned on",
  "settings.maintenance.disabled": "Maintenance mode turned off",
  "settings.sms.tested": "Test SMS sent",
  "settings.sms.test_failed": "Test SMS failed",
  "specialization.created": "Specialization added",
  "specialization.updated": "Specialization edited",
  "specialization.deactivated": "Specialization deactivated",
  "specialization.reactivated": "Specialization reactivated",
  "user.password.reset": "Staff password reset",
  "user.profile.updated": "Profile updated",
  "user.clinic.changed": "Moved to another clinic",
  "user.role.changed": "Role changed",
  "user.sessions.revoked": "Signed out everywhere by an admin",
  "user.deactivated": "Account deactivated",
  "user.reactivated": "Account reactivated",
};

const AREAS: Record<string, string> = {
  auth: "Sign-in and security",
  appointment: "Appointments",
  clinic: "Clinics",
  clinic_admin: "Clinic admins",
  clinic_staff: "Clinic staff",
  doctor: "Doctors",
  patient: "Patients",
  payment: "Payments",
  review: "Reviews",
  roles: "Roles and permissions",
  service: "Services",
  settings: "Settings",
  specialization: "Specializations",
  user: "User accounts",
};

const sentence = (text: string) => {
  const words = text.replace(/[._]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export const actionLabel = (action: string) => ACTIONS[action] ?? sentence(action);
export const areaLabel = (area: string) => AREAS[area] ?? sentence(area);

export type AuditPerson = { id: string; name: string; email?: string; role?: BackendRole };

export type AuditRow = {
  id: string;
  createdAt: string;
  action: string;
  entity: string;
  entityId?: string;
  actorRole: BackendRole | "anonymous";
  actor: AuditPerson | null;
  subject: AuditPerson | null;
  clinic: { id: string; name: string; code: string } | null;
  ip?: string;
  userAgent?: string;
  before: unknown;
  after: unknown;
  flagged: boolean;
  offHours: boolean;
  result: "success" | "failure";
};
