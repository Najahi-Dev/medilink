import React, { useCallback, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BellIcon, CalendarCheckIcon, CalendarXIcon, ClockIcon, FileTextIcon } from 'lucide-react';
import { useClickOutside } from '../../hooks/useClickOutside';
import type { AppNotification, NotificationKind } from '../../types/medilink';
import { cn } from '../../utils/cn';
import { popoverMotion } from '../../utils/motion';

const kindMeta: Record<NotificationKind, {icon: typeof BellIcon;className: string;}> = {
  booking: { icon: CalendarCheckIcon, className: 'bg-confirmed-bg text-confirmed-fg' },
  reminder: { icon: ClockIcon, className: 'bg-pending-bg text-pending-fg' },
  result: { icon: FileTextIcon, className: 'bg-completed-bg text-completed-fg' },
  cancellation: { icon: CalendarXIcon, className: 'bg-cancelled-bg text-cancelled-fg' }
};

interface NotificationBellProps {
  items: AppNotification[];
  /** When provided, the bell is controlled: read state lives with the caller. */
  onRead?: (n: AppNotification) => void;
  onMarkAll?: () => void;
  onViewAll?: () => void;
}

export function NotificationBell({ items: initial, onRead, onMarkAll, onViewAll }: NotificationBellProps) {
  const [local, setLocal] = useState(initial);
  const controlled = Boolean(onRead);
  const items = controlled ? initial : local;
  const setItems = (fn: (list: AppNotification[]) => AppNotification[]) => {
    if (!controlled) setLocal(fn);
  };
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(ref, close, open);
  const unread = items.filter((i) => i.unread).length;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={`Notifications, ${unread} unread`}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'relative grid h-11 w-11 place-items-center rounded-lg text-ink-700 transition-colors duration-150 hover:bg-canvas',
          open && 'bg-canvas'
        )}>
        
        <BellIcon className="h-5 w-5" />
        {unread > 0 &&
        <span className="absolute right-1.5 top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-danger-600 px-1 text-[11px] font-semibold text-white ring-2 ring-white">
            {unread}
          </span>
        }
      </button>
      <AnimatePresence>
        {open &&
        <motion.div
          {...popoverMotion}
          className="absolute right-0 top-full z-40 mt-2 w-[340px] max-w-[calc(100vw-1.5rem)] origin-top-right rounded-card border border-line bg-white shadow-pop">
          
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <p className="text-sm font-semibold text-ink-900">Notifications</p>
              <button
              type="button"
              disabled={unread === 0}
              onClick={() => {
                setItems((list) => list.map((i) => ({ ...i, unread: false })));
                onMarkAll?.();
              }}
              className="rounded-md px-2 py-1 text-xs font-semibold text-primary-700 hover:bg-primary-50 disabled:text-ink-400 disabled:hover:bg-transparent">
              
                Mark all as read
              </button>
            </div>
            <ul className="max-h-80 divide-y divide-line overflow-y-auto">
              {items.map((n) => {
              const { icon: Icon, className } = kindMeta[n.kind];
              return (
                <li key={n.id}>
                    <button
                    type="button"
                    onClick={() => {
                      setItems((list) => list.map((i) => i.id === n.id ? { ...i, unread: false } : i));
                      if (onRead) {
                        setOpen(false);
                        onRead(n);
                      }
                    }}
                    className={cn('flex w-full gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-canvas', n.unread && 'bg-primary-50/50')}>
                    
                      <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg', className)} aria-hidden>
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-ink-900">{n.title}</span>
                          {n.unread && <span className="h-2 w-2 shrink-0 rounded-full bg-primary-600" aria-label="Unread" />}
                        </span>
                        <span className="mt-0.5 block text-sm text-ink-600">{n.body}</span>
                        <span className="mt-1 block text-xs text-ink-500">{n.time}</span>
                      </span>
                    </button>
                  </li>);

            })}
            </ul>
            <div className="border-t border-line p-2">
              <button
              type="button"
              onClick={() => {
                setOpen(false);
                onViewAll?.();
              }}
              className="h-10 w-full rounded-lg text-sm font-semibold text-primary-700 transition-colors duration-150 hover:bg-primary-50">
              
                View all notifications
              </button>
            </div>
          </motion.div>
        }
      </AnimatePresence>
    </div>);

}