import { addMinutes, format } from 'date-fns';
import type { PatientAppointment } from '../types/medilink';
import { apptDateTime, locationLabel } from './appointments';

export function downloadIcs(a: PatientAppointment) {
  const start = apptDateTime(a);
  const stamp = (d: Date) => format(d, "yyyyMMdd'T'HHmmss");
  const ics = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'PRODID:-//MediLink//Patient App//EN',
  'BEGIN:VEVENT',
  `UID:${a.id}@medilink.health`,
  `DTSTART:${stamp(start)}`,
  `DTEND:${stamp(addMinutes(start, 30))}`,
  `SUMMARY:${a.service} with ${a.doctor}`,
  `LOCATION:${locationLabel(a)}`,
  `DESCRIPTION:MediLink reference ${a.id}. Arrive 10 minutes early.`,
  'END:VEVENT',
  'END:VCALENDAR'].
  join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `medilink-${a.id}.ics`;
  link.click();
  URL.revokeObjectURL(url);
}