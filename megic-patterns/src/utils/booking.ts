import { format, parseISO } from 'date-fns';
import { branchDetails } from '../data/branchDetails';
import { publicDoctors } from '../data/publicDoctors';
import type { BookingIntent } from '../types/medilink';

export function describeIntent(intent: BookingIntent) {
  const doctor = publicDoctors.find((d) => d.id === intent.doctorId);
  const branch = branchDetails.find((b) => b.id === (intent.branchId ?? doctor?.branchId));
  const date = intent.date ? format(parseISO(intent.date), 'EEE d MMM') : null;
  return {
    hasSlot: Boolean(intent.time),
    doctor,
    parts: [
    doctor?.name ?? intent.specialization ?? 'Any specialization',
    date ? intent.time ? `${date} · ${intent.time}` : date : 'Any date',
    branch?.name ?? 'Any clinic',
    intent.consultType === 'online' ? 'Online' : 'In-person']

  };
}