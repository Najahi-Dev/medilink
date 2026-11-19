import { addDays, format, parseISO, startOfWeek } from 'date-fns';
import { TODAY } from '../data/clinic';
import type { BlockedPeriod, DoctorAppointment } from '../types/doctor';

export const TODAY_KEY = format(TODAY, 'yyyy-MM-dd');

export const toMinutes = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

export const endTime = (a: Pick<DoctorAppointment, 'time' | 'duration'>) => {
  const total = toMinutes(a.time) + a.duration;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

export const isActive = (a: DoctorAppointment) => a.status === 'pending' || a.status === 'confirmed';

export const sortByDateTime = (a: DoctorAppointment, b: DoctorAppointment) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`);

export function weekDays(anchor: Date) {
  const start = startOfWeek(anchor, { weekStartsOn: 1 });
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function findConflicts(block: Pick<BlockedPeriod, 'from' | 'to' | 'allDay' | 'startTime' | 'endTime'>, list: DoctorAppointment[]) {
  return list.
  filter((a) => {
    if (!isActive(a) || a.date < block.from || a.date > block.to) return false;
    if (block.allDay) return true;
    const s = toMinutes(a.time);
    const e = s + a.duration;
    return s < toMinutes(block.endTime) && e > toMinutes(block.startTime);
  }).
  sort(sortByDateTime);
}

export function isDateBlocked(date: Date, blocks: BlockedPeriod[]) {
  const key = format(date, 'yyyy-MM-dd');
  return blocks.find((b) => key >= b.from && key <= b.to);
}

export function formatBlockRange(b: BlockedPeriod) {
  const from = parseISO(b.from);
  const to = parseISO(b.to);
  const range = b.from === b.to ? format(from, 'EEE d MMM yyyy') : `${format(from, 'd MMM')} – ${format(to, 'd MMM yyyy')}`;
  return b.allDay ? `${range} · All day` : `${range} · ${b.startTime}–${b.endTime}`;
}

export const nowStamp = () => `9 Nov 2026, ${format(new Date(), 'HH:mm')}`;

export const apptDateLabel = (a: Pick<DoctorAppointment, 'date'>, pattern = 'EEE d MMM') => format(parseISO(a.date), pattern);