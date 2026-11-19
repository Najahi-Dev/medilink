import { differenceInHours, format, parseISO } from 'date-fns';
import { NOW } from '../data/clinic';
import type { PatientAppointment } from '../types/medilink';

export const apptDateTime = (a: Pick<PatientAppointment, 'date' | 'time'>) => parseISO(`${a.date}T${a.time}:00`);

export const isUpcoming = (a: PatientAppointment) => a.status === 'pending' || a.status === 'confirmed';

export function splitAppointments(list: PatientAppointment[]) {
  const asc = (a: PatientAppointment, b: PatientAppointment) => apptDateTime(a).getTime() - apptDateTime(b).getTime();
  return {
    upcoming: list.filter(isUpcoming).sort(asc),
    previous: list.filter((a) => a.status === 'completed' || a.status === 'noShow').sort((a, b) => asc(b, a)),
    cancelled: list.filter((a) => a.status === 'cancelled').sort((a, b) => asc(b, a))
  };
}

export const formatApptDate = (a: Pick<PatientAppointment, 'date'>, pattern = 'EEE d MMM') => format(parseISO(a.date), pattern);

export const hoursUntil = (a: PatientAppointment) => differenceInHours(apptDateTime(a), NOW);

export type TimelineState = 'done' | 'current' | 'upcoming' | 'stopped';

export function buildTimeline(a: PatientAppointment): {label: string;detail: string;state: TimelineState;}[] {
  const booked = { label: 'Booked', detail: a.bookedAt, state: 'done' as TimelineState };
  if (a.status === 'cancelled') {
    return [booked, { label: 'Cancelled', detail: `${a.cancelledAt ?? ''}${a.cancelReason ? ` · ${a.cancelReason}` : ''}`, state: 'stopped' }];
  }
  const confirmed = a.confirmedAt ?
  { label: 'Confirmed', detail: a.confirmedAt, state: 'done' as TimelineState } :
  { label: 'Confirmed', detail: 'Awaiting clinic confirmation, usually within 2 hours', state: 'current' as TimelineState };
  if (a.status === 'noShow') {
    return [booked, confirmed, { label: 'Missed', detail: `Not attended on ${formatApptDate(a)} at ${a.time}`, state: 'stopped' }];
  }
  const completed = a.completedAt ?
  { label: 'Completed', detail: a.completedAt, state: 'done' as TimelineState } :
  { label: 'Completed', detail: `Scheduled for ${formatApptDate(a, 'EEE d MMM')} at ${a.time}`, state: (a.confirmedAt ? 'current' : 'upcoming') as TimelineState };
  return [booked, confirmed, completed];
}

export function locationLabel(a: PatientAppointment) {
  return a.consultType === 'online' ? 'Online video consultation' : a.branch;
}