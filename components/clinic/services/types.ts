// Services at the clinic admin's clinic, as GET /clinic/services returns them (CA-2, screen C7).

export type VisitType = "in_person" | "online";

export type ServiceDoctor = { id: string; name: string; offersAll: boolean };

export type ClinicService = {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: number;
  consultationTypes: VisitType[];
  isActive: boolean;
  doctors: ServiceDoctor[];
  upcomingAppointments: number;
  bookings30d: number;
};

export type ServicesResponse = {
  items: ClinicService[];
  doctors: ServiceDoctor[];
  counts: { active: number; inactive: number };
  currency: string;
};

export const VISIT_LABEL: Record<VisitType, string> = { in_person: "In person", online: "Video" };
