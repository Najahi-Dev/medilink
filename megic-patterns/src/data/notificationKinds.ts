import { CalendarCheckIcon, CalendarXIcon, ClockIcon, FileTextIcon } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { NotificationKind } from '../types/medilink';

export const notificationKindMeta: Record<NotificationKind, {icon: LucideIcon;className: string;}> = {
  booking: { icon: CalendarCheckIcon, className: 'bg-confirmed-bg text-confirmed-fg' },
  reminder: { icon: ClockIcon, className: 'bg-pending-bg text-pending-fg' },
  result: { icon: FileTextIcon, className: 'bg-completed-bg text-completed-fg' },
  cancellation: { icon: CalendarXIcon, className: 'bg-cancelled-bg text-cancelled-fg' }
};