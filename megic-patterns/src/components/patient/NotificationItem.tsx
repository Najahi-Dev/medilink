import React from 'react';
import { notificationKindMeta } from '../../data/notificationKinds';
import type { AppNotification } from '../../types/medilink';
import { cn } from '../../utils/cn';

export function NotificationItem({ notification: n, onOpen, compact = false }: {notification: AppNotification;onOpen: () => void;compact?: boolean;}) {
  const { icon: Icon, className } = notificationKindMeta[n.kind];
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className={cn('flex w-full gap-3 text-left transition-colors duration-150 hover:bg-canvas', compact ? 'rounded-lg px-2 py-2.5' : 'px-4 py-4 sm:px-5', n.unread && !compact && 'bg-primary-50/40')}>
        
        <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-lg', className)} aria-hidden>
          <Icon className="h-[18px] w-[18px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className={cn('truncate text-sm text-ink-900', n.unread ? 'font-semibold' : 'font-medium')}>{n.title}</span>
            {n.unread && <span className="h-2 w-2 shrink-0 rounded-full bg-primary-600" aria-label="Unread" />}
          </span>
          <span className={cn('mt-0.5 block text-sm text-ink-600', compact && 'truncate')}>{n.body}</span>
          <span className="mt-1 block text-xs text-ink-500">{n.time}</span>
        </span>
      </button>
    </li>);

}