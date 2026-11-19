import { LOCALE } from "./format";

// Instants shown in the clinic's time zone (not the server's or the browser's), for schedules and
// appointments. Same locale as lib/format.ts. Formatters are cached per time zone.

const cache = new Map<string, { time: Intl.DateTimeFormat; day: Intl.DateTimeFormat; key: Intl.DateTimeFormat }>();
const formatters = (timeZone: string) => {
  if (!cache.has(timeZone)) {
    cache.set(timeZone, {
      time: new Intl.DateTimeFormat(LOCALE, { hour: "numeric", minute: "2-digit", timeZone }),
      day: new Intl.DateTimeFormat(LOCALE, { weekday: "short", month: "short", day: "numeric", timeZone }),
      key: new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone }),
    });
  }
  return cache.get(timeZone)!;
};

/** e.g. "9:30 AM" in the clinic's time zone. */
export const formatTimeIn = (iso: string | Date, timeZone: string) => formatters(timeZone).time.format(new Date(iso));

/** e.g. "Tue, Nov 3 · 9:30 AM" in the clinic's time zone. */
export const formatDateTimeIn = (iso: string | Date, timeZone: string) =>
  `${formatters(timeZone).day.format(new Date(iso))} · ${formatters(timeZone).time.format(new Date(iso))}`;

/** e.g. "Tue, Nov 3" in the clinic's time zone. */
export const formatDayIn = (iso: string | Date, timeZone: string) => formatters(timeZone).day.format(new Date(iso));

/** The clinic-local calendar day of an instant, "YYYY-MM-DD". */
export const dayKeyIn = (iso: string | Date, timeZone: string) => formatters(timeZone).key.format(new Date(iso));

const partsCache = new Map<string, Intl.DateTimeFormat>();
/** Calendar-page parts of an instant in the clinic's time zone: { weekday: "Fri", day: "20", month: "Nov" }. */
export const dayPartsIn = (iso: string | Date, timeZone: string) => {
  if (!partsCache.has(timeZone)) partsCache.set(timeZone, new Intl.DateTimeFormat(LOCALE, { weekday: "short", day: "numeric", month: "short", timeZone }));
  const parts = Object.fromEntries(partsCache.get(timeZone)!.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return { weekday: parts.weekday ?? "", day: parts.day ?? "", month: parts.month ?? "" };
};
