// Single place to change the clinic's locale and currency. A fixed locale keeps
// server and client output identical, so formatted dates never cause hydration mismatches.
export const LOCALE = "en-US";
export const CURRENCY = "USD";

const time = new Intl.DateTimeFormat(LOCALE, { hour: "numeric", minute: "2-digit" });
const weekdayShort = new Intl.DateTimeFormat(LOCALE, { weekday: "short" });
const monthShort = new Intl.DateTimeFormat(LOCALE, { month: "short" });
const longDate = new Intl.DateTimeFormat(LOCALE, {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
});
const money = new Intl.NumberFormat(LOCALE, { style: "currency", currency: CURRENCY });

/** Formats minutes-after-midnight as a clock time, e.g. 570 → "9:30 AM". */
export function formatMinutes(minutes: number) {
  const d = new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60);
  return time.format(d);
}

export const formatWeekday = (d: Date) => weekdayShort.format(d);
export const formatMonth = (d: Date) => monthShort.format(d);
export const formatLongDate = (d: Date) => longDate.format(d);
export const formatMoney = (amount: number) => money.format(amount);

const shortDate = new Intl.DateTimeFormat(LOCALE, { weekday: "short", month: "short", day: "numeric" });
export const formatShortDate = (d: Date) => shortDate.format(d);

/** Order of day/month/year fields for this locale, e.g. en-US → month, day, year. */
export const DATE_FIELD_ORDER = new Intl.DateTimeFormat(LOCALE)
  .formatToParts(new Date(2000, 0, 2))
  .map((p) => p.type)
  .filter((t): t is "day" | "month" | "year" => t === "day" || t === "month" || t === "year");

const timeOnly = new Intl.DateTimeFormat(LOCALE, { hour: "numeric", minute: "2-digit" });
/** Clock time of an ISO timestamp, e.g. "9:30 AM". */
export const formatTime = (iso: string | Date) => timeOnly.format(new Date(iso));

/** e.g. "Tue, Nov 3 · 9:30 AM" */
export const formatDateTime = (iso: string | Date) =>
  `${shortDate.format(new Date(iso))} · ${timeOnly.format(new Date(iso))}`;

const count = new Intl.NumberFormat(LOCALE);
export const formatCount = (n: number) => count.format(n);

const weekdayLong = new Intl.DateTimeFormat(LOCALE, { weekday: "long", timeZone: "UTC" });
/** Day name for a day-of-week number (0 = Sunday … 6 = Saturday), e.g. 1 → "Monday". */
export const formatDayOfWeek = (dayOfWeek: number) => weekdayLong.format(new Date(Date.UTC(2023, 0, 1 + dayOfWeek)));

/** "08:30" (24-hour clock) → locale clock time, e.g. "8:30 AM". */
export const formatClockTime = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? formatMinutes(h * 60 + m) : hhmm;
};
