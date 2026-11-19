// Shapes returned by GET /clinics/summary (super-admin clinic management, screen S3).

export type OpeningHour = { dayOfWeek: number; open: string; close: string; isClosed?: boolean };

export type ClinicAdmin = { id: string; name: string; email: string; isActive: boolean };

export type ClinicSummary = {
  _id: string;
  name: string;
  code: string;
  address?: string;
  city?: string;
  phone?: string;
  email?: string;
  timezone?: string;
  location?: { lat?: number; lng?: number };
  openingHours?: OpeningHour[];
  isActive: boolean;
  createdAt: string;
  admins: ClinicAdmin[];
  doctorCount: number;
  upcomingAppointments: number;
};

/** Monday-first display order (0 = Sunday in the data). */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

/** Default hours for a new clinic: Mon–Sat 08:00–20:00, closed on Sunday. */
export const DEFAULT_HOURS: OpeningHour[] = WEEK_ORDER.map((dayOfWeek) => ({
  dayOfWeek,
  open: "08:00",
  close: "20:00",
  isClosed: dayOfWeek === 0,
}));

/** One row per weekday, filling gaps from the defaults. */
export function normaliseHours(hours: OpeningHour[] | undefined): OpeningHour[] {
  return WEEK_ORDER.map((dayOfWeek) => {
    const saved = hours?.find((item) => Number(item.dayOfWeek) === dayOfWeek);
    return saved
      ? { dayOfWeek, open: saved.open ?? "08:00", close: saved.close ?? "20:00", isClosed: Boolean(saved.isClosed) }
      : DEFAULT_HOURS.find((item) => item.dayOfWeek === dayOfWeek)!;
  });
}

export const mapLink = (location?: { lat?: number; lng?: number }) =>
  location?.lat != null && location?.lng != null ? `https://www.google.com/maps?q=${location.lat},${location.lng}` : null;
