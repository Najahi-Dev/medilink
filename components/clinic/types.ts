import type { OpeningHour } from "@/components/super-admin/clinics/types";

// The clinic admin's own clinic, as GET /clinic returns it (CA-0, CA-1).

export type MyClinic = {
  id: string;
  name: string;
  code: string;
  address: string | null;
  city: string | null;
  phone: string | null;
  email: string | null;
  location: { lat: number; lng: number } | null;
  timezone: string;
  isActive: boolean;
  openingHours: OpeningHour[];
  closures: { date: string; reason: string | null }[];
  /** Today in clinic time, "YYYY-MM-DD". */
  today: string;
  counts: { doctors: number; reception: number; services: number };
};

/** Booked appointments a change would leave outside opening hours (409 from the backend). */
export type Affected = {
  affectedCount: number;
  affected: { id: string; startsAt: string; status: string; patient: { name: string } | null; doctor: { name: string } | null }[];
};

export type Strategy = "keep" | "cancel";
