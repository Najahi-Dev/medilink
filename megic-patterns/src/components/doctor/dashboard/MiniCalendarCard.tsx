import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { TODAY } from '../../../data/clinic';
import type { BlockedPeriod, DoctorAppointment } from '../../../types/doctor';
import { isActive, isDateBlocked } from '../../../utils/doctorSchedule';
import { Calendar } from '../../ui/Calendar';

interface MiniCalendarCardProps {
  appointments: DoctorAppointment[];
  blocks: BlockedPeriod[];
}

export function MiniCalendarCard({ appointments, blocks }: MiniCalendarCardProps) {
  const [selected, setSelected] = useState<Date>(TODAY);
  const key = format(selected, 'yyyy-MM-dd');
  const dayAppointments = appointments.filter((a) => a.date === key && isActive(a));
  const block = isDateBlocked(selected, blocks);

  return (
    <section className="rounded-card border border-line bg-white p-5 shadow-card" aria-labelledby="mini-cal-title">
      <h2 id="mini-cal-title" className="sr-only">
        Calendar
      </h2>
      <Calendar
        selected={selected}
        onSelect={setSelected}
        className="mx-auto"
        getDayMarker={(d) => {
          if (isDateBlocked(d, blocks)) return 'blocked';
          const k = format(d, 'yyyy-MM-dd');
          return appointments.some((a) => a.date === k && isActive(a)) ? 'busy' : undefined;
        }} />
      
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink-900">{format(selected, 'EEEE, d MMM')}</p>
          <p className="text-sm text-ink-600" aria-live="polite">
            {block ? `Blocked · ${block.reason}` : dayAppointments.length ? `${dayAppointments.length} active appointment${dayAppointments.length > 1 ? 's' : ''}` : 'No appointments'}
          </p>
        </div>
        <Link to={`/doctor/appointments?view=calendar&mode=day&date=${key}`} className="shrink-0 rounded-md text-sm font-semibold text-primary-700 hover:underline">
          Open day
        </Link>
      </div>
      <ul className="mt-3 flex gap-4 text-xs text-ink-600" aria-label="Legend">
        <li className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-primary-500" aria-hidden />
          Has appointments
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-cancelled-bg" aria-hidden />
          Blocked
        </li>
      </ul>
    </section>);

}