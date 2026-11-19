// Doctors and clinic staff at the clinic admin's clinic (CA-3, CA-4), as the /clinic/* API returns them.

export type AccountState = "active" | "invited" | "inactive";
export type VisitType = "in_person" | "online";
export type Option = { id: string; name: string };

export type DoctorRow = {
  id: string;
  userId: string;
  name: string;
  email: string | null;
  mobile: string | null;
  state: AccountState;
  isActive: boolean;
  lastLoginAt: string | null;
  specializations: Option[];
  consultationTypes: VisitType[];
  offersAllServices: boolean;
  services: (Option & { isActive: boolean })[];
  consultationDurationMinutes: number;
  qualifications: string | null;
  registrationNumber: string | null;
  experienceYears: number | null;
  languages: string[];
  biography: string | null;
  upcomingAppointments: number;
  createdAt: string;
};

export type DoctorsResponse = {
  items: DoctorRow[];
  counts: { active: number; inactive: number };
  specializations: Option[];
  services: Option[];
};

export type DoctorDetailResponse = {
  doctor: DoctorRow & { completed30d: number; activeSessions: number };
  schedule: {
    weekly: { dayOfWeek: number; startTime: string; endTime: string }[];
    timeOff: { type: "leave" | "block"; startAt: string; endAt: string; reason: string | null }[];
  };
  upcoming: {
    id: string;
    startsAt: string;
    status: string;
    consultationType: VisitType;
    patient: { name: string; patientId: string | null } | null;
    service: { name: string } | null;
  }[];
  specializations: Option[];
  services: Option[];
};

export type StaffRole = "clinic_admin" | "doctor" | "receptionist";

export type StaffRow = {
  id: string;
  role: StaffRole;
  name: string;
  email: string | null;
  mobile: string | null;
  state: AccountState;
  lastLoginAt: string | null;
  createdAt: string;
  doctorId: string | null;
  isSelf: boolean;
};

export type StaffResponse = { items: StaffRow[]; counts: Record<StaffRole, number> };

export const STAFF_ROLE: Record<StaffRole, string> = { clinic_admin: "Clinic admin", doctor: "Doctor", receptionist: "Reception" };
