import { LOCALE } from "./format";

// Appointment lengths, e.g. 45 → "45 min", 90 → "1 h 30 min". Kept beside lib/format.ts (same locale).

const number = new Intl.NumberFormat(LOCALE);

export function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${number.format(m)} min`;
  return m ? `${number.format(h)} h ${number.format(m)} min` : `${number.format(h)} h`;
}
