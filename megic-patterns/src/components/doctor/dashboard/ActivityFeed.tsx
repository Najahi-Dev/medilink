import React from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheckIcon, CalendarClockIcon, CalendarPlusIcon, CalendarXIcon } from 'lucide-react';
import { doctorActivity } from '../../../data/doctorPortal';
import type { ActivityKind } from '../../../types/doctor';
import { cn } from '../../../utils/cn';

const meta: Record<ActivityKind, {icon: typeof CalendarPlusIcon;className: string;label: string;}> = {
  booked: { icon: CalendarPlusIcon, className: 'bg-primary-50 text-primary-700', label: 'New booking' },
  rescheduled: { icon: CalendarClockIcon, className: 'bg-pending-bg text-pending-fg', label: 'Changed' },
  cancelled: { icon: CalendarXIcon, className: 'bg-cancelled-bg text-cancelled-fg', label: 'Cancelled' },
  confirmed: { icon: CalendarCheckIcon, className: 'bg-confirmed-bg text-confirmed-fg', label: 'Confirmed' }
};

export function ActivityFeed() {
  return (
    <section className="rounded-card border border-line bg-white p-5 shadow-card" aria-labelledby="activity-title">
      <h2 id="activity-title" className="text-base font-semibold text-ink-900">
        Recent activity
      </h2>
      <ul className="mt-4 space-y-1">
        {doctorActivity.map((item) => {
          const { icon: Icon, className, label } = meta[item.kind];
          return (
            <li key={item.id}>
              <Link to={`/doctor/appointments/${item.appointmentId}`} className="-mx-2 flex gap-3 rounded-lg px-2 py-2.5 transition-colors duration-150 hover:bg-canvas">
                <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg', className)} aria-hidden>
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="sr-only">{label}: </span>
                  <span className="font-semibold text-ink-900">{item.patient}</span> <span className="text-ink-600">{item.text}</span>
                  <span className="mt-0.5 block text-xs text-ink-500">{item.time}</span>
                </span>
              </Link>
            </li>);

        })}
      </ul>
    </section>);

}