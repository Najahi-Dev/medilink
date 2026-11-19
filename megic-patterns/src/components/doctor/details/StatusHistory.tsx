import React from 'react';
import { statusMeta } from '../../../data/status';
import type { StatusEvent } from '../../../types/doctor';
import { cn } from '../../../utils/cn';

const dotFor = (e: StatusEvent) => {
  if (e.status === 'booked') return 'bg-primary-600';
  if (e.status === 'rescheduled') return 'bg-pending-dot';
  return statusMeta[e.status].dot;
};

export function StatusHistory({ events }: {events: StatusEvent[];}) {
  const ordered = [...events].reverse();
  return (
    <ol aria-label="Status history">
      {ordered.map((e, i) =>
      <li key={`${e.label}-${i}`} className="relative flex gap-3 pb-5 last:pb-0">
          {i < ordered.length - 1 && <span className="absolute left-[5px] top-4 h-[calc(100%-12px)] w-0.5 rounded-full bg-line" aria-hidden />}
          <span className={cn('relative mt-1.5 h-3 w-3 shrink-0 rounded-full ring-4 ring-white', dotFor(e))} aria-hidden />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink-900">{e.label}</p>
            <p className="text-xs text-ink-500">
              {e.at} · {e.by}
            </p>
            {e.note && <p className="mt-1 text-sm text-ink-700">{e.note}</p>}
          </div>
        </li>
      )}
    </ol>);

}