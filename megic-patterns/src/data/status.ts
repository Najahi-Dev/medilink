import type { AppointmentStatus } from '../types/medilink';

export const statusMeta: Record<AppointmentStatus, {label: string;badge: string;dot: string;hex: string;usage: string;}> = {
  pending: { label: 'Pending', badge: 'bg-pending-bg text-pending-fg', dot: 'bg-pending-dot', hex: '#F59E0B', usage: 'Requested, awaiting clinic confirmation' },
  confirmed: { label: 'Confirmed', badge: 'bg-confirmed-bg text-confirmed-fg', dot: 'bg-confirmed-dot', hex: '#3B82F6', usage: 'Slot reserved and confirmed with patient' },
  completed: { label: 'Completed', badge: 'bg-completed-bg text-completed-fg', dot: 'bg-completed-dot', hex: '#22C55E', usage: 'Visit took place and was closed' },
  cancelled: { label: 'Cancelled', badge: 'bg-cancelled-bg text-cancelled-fg', dot: 'bg-cancelled-dot', hex: '#EF4444', usage: 'Cancelled by patient or clinic' },
  noShow: { label: 'No-show', badge: 'bg-noshow-bg text-noshow-fg', dot: 'bg-noshow-dot', hex: '#94A3B8', usage: 'Patient did not attend' }
};

export const statusOrder: AppointmentStatus[] = ['pending', 'confirmed', 'completed', 'cancelled', 'noShow'];

export const statusFilterOptions = [
{ value: 'all', label: 'All statuses' },
{ value: 'pending', label: 'Pending' },
{ value: 'confirmed', label: 'Confirmed' },
{ value: 'completed', label: 'Completed' },
{ value: 'cancelled', label: 'Cancelled' },
{ value: 'noShow', label: 'No-show' }];