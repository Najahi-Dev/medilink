const AppError = require("./AppError");

// Clock-time helpers shared by availability, slot generation and conflict checks.
// "Minutes" = minutes after local midnight in the clinic's timezone.

const parseTime = (time) => {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time || "");
  if (!match) throw new AppError("Time must use HH:mm (24-hour) format", 422);
  return Number(match[1]) * 60 + Number(match[2]);
};

/** The instant at `minutes` past local midnight of calendar day `day` (UTC-midnight Date) in `timezone`. */
const toDateWithMinutes = (day, minutes, timezone) => {
  const year = day.getUTCFullYear();
  const month = day.getUTCMonth() + 1;
  const date = day.getUTCDate();
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const targetAsUtc = Date.UTC(year, month - 1, date, hour, minute);
  let timestamp = targetAsUtc;
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone || "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = Object.fromEntries(formatter.formatToParts(new Date(timestamp))
      .filter((part) => part.type !== "literal")
      .map(({ type, value }) => [type, Number(value)]));
    const representedAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
    const difference = targetAsUtc - representedAsUtc;
    timestamp += difference;
    if (difference === 0) break;
  }
  return new Date(timestamp);
};

const overlaps = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && bStart < aEnd;

const clinicOpen = (clinic, day, start, end) => {
  const dayStart = new Date(day);
  dayStart.setUTCHours(0, 0, 0, 0);
  if (clinic.holidays?.some((holiday) => new Date(holiday).toISOString().slice(0, 10) === dayStart.toISOString().slice(0, 10))) return false;
  const hours = clinic.openingHours?.find((item) => Number(item.dayOfWeek) === dayStart.getUTCDay());
  if (!hours) return !clinic.openingHours?.length;
  if (hours.isClosed) return false;
  return start >= parseTime(hours.open) && end <= parseTime(hours.close);
};

/** Today's calendar date in `timezone`, as a UTC-midnight Date. */
const clinicToday = (timezone, now = new Date()) => {
  const local = new Intl.DateTimeFormat("en-CA", { timeZone: timezone || "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return new Date(`${local}T00:00:00.000Z`);
};

module.exports = { parseTime, toDateWithMinutes, overlaps, clinicOpen, clinicToday };
