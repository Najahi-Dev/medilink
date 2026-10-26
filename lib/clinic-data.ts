// Mock data until the booking API exists.

export type VisitType = "clinic" | "video";

export type Doctor = {
  id: string;
  name: string;
  credentials: string;
  specialty: string;
  yearsExperience: number;
  rating: number;
  reviews: number;
  languages: string[];
  fee: number;
  videoFee: number;
  clinic: { name: string; address: string };
};

export const doctor: Doctor = {
  id: "dr-reyes",
  name: "Dr. Elena Reyes",
  credentials: "MBBS, MD",
  specialty: "Cardiology",
  yearsExperience: 12,
  rating: 4.9,
  reviews: 128,
  languages: ["English", "Spanish"],
  fee: 45,
  videoFee: 35,
  clinic: { name: "MediLink Heart Centre", address: "24 Harbour Street, Suite 300" },
};

export type Period = "morning" | "afternoon" | "evening";

export type Slot = { minutes: number; period: Period; available: boolean };

export const PERIODS: { id: Period; label: string; from: number; to: number }[] = [
  { id: "morning", label: "Morning", from: 8 * 60, to: 11 * 60 + 45 },
  { id: "afternoon", label: "Afternoon", from: 12 * 60, to: 16 * 60 + 45 },
  { id: "evening", label: "Evening", from: 17 * 60, to: 20 * 60 },
];

export const REASONS = ["Routine checkup", "Follow-up", "New symptoms", "Prescription refill"];

/** Deterministic pseudo-availability so the mock schedule is stable between renders. */
export function getSlots(date: Date, now: number): Slot[] {
  const seed = date.getFullYear() * 400 + date.getMonth() * 31 + date.getDate();
  const isSunday = date.getDay() === 0;
  const slots: Slot[] = [];
  for (const period of PERIODS) {
    for (let m = period.from; m <= period.to; m += 30) {
      const start = new Date(date);
      start.setHours(0, m, 0, 0);
      const booked = (seed * 7 + m * 13) % 5 === 0 || (seed + m) % 7 === 0;
      slots.push({
        minutes: m,
        period: period.id,
        available: !isSunday && !booked && start.getTime() > now,
      });
    }
  }
  return slots;
}

export type BookingDay = { date: Date; key: string; slots: Slot[] };

export const SLOT_MINUTES = 30;

/** The next `count` days starting today, with their slots. */
export function getBookingDays(now: number, count = 14): BookingDay[] {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(today);
    date.setDate(today.getDate() + i);
    const key = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
    return { date, key, slots: getSlots(date, now) };
  });
}
