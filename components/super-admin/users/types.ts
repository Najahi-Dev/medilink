// Shapes returned by GET /users and GET /users/:id (screen S5), plus role names as people read them.
import type { ClinicRef } from "@/components/super-admin/clinic-admins/types";

export type BackendRole = "patient" | "doctor" | "receptionist" | "clinic_admin" | "super_admin";

export const ROLE_NAME: Record<BackendRole, string> = {
  patient: "Patient",
  doctor: "Doctor",
  receptionist: "Reception",
  clinic_admin: "Clinic admin",
  super_admin: "Super admin",
};

export const ROLE_ORDER: BackendRole[] = ["super_admin", "clinic_admin", "doctor", "receptionist", "patient"];

/** Roles a super admin can move a staff account to from this screen (the backend never assigns super admin). */
export const ASSIGNABLE_ROLES: BackendRole[] = ["clinic_admin", "doctor", "receptionist"];

export type UserRow = {
  id: string;
  name: string;
  email?: string;
  mobile?: string;
  patientId?: string;
  role: BackendRole;
  isActive: boolean;
  mustChangePassword?: boolean;
  mfaEnabled?: boolean;
  lastLoginAt?: string;
  createdAt: string;
  clinic: ClinicRef | null;
};

export type UserClinic = ClinicRef & { role: BackendRole; membershipActive: boolean };

export type UserDetail = Omit<UserRow, "clinic"> & {
  nic?: string;
  dateOfBirth?: string;
  isProfileComplete?: boolean;
  activeSessions: number;
  clinics: UserClinic[];
  doctor: { id: string; isActive: boolean; upcomingAppointments: number } | null;
};

export const isStaff = (role: BackendRole) => role === "doctor" || role === "receptionist" || role === "clinic_admin";
