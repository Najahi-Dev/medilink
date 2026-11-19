import React from 'react';
import type { SupportStatus } from '../../types/medilink';
import { cn } from '../../utils/cn';

const styles: Record<SupportStatus, {badge: string;dot: string;}> = {
  Open: { badge: 'bg-pending-bg text-pending-fg', dot: 'bg-pending-dot' },
  'In progress': { badge: 'bg-confirmed-bg text-confirmed-fg', dot: 'bg-confirmed-dot' },
  Resolved: { badge: 'bg-completed-bg text-completed-fg', dot: 'bg-completed-dot' },
  Closed: { badge: 'bg-noshow-bg text-noshow-fg', dot: 'bg-noshow-dot' }
};

export function SupportStatusBadge({ status }: {status: SupportStatus;}) {
  return (
    <span className={cn('inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold', styles[status].badge)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', styles[status].dot)} aria-hidden />
      {status}
    </span>);

}