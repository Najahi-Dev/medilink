import React from 'react';
import { Link } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { ChevronRightIcon, ClockIcon, MapPinIcon, RotateCcwIcon, VideoIcon } from 'lucide-react';
import type { PatientAppointment } from '../../types/medilink';
import { isUpcoming, locationLabel } from '../../utils/appointments';
import { Button } from '../ui/Button';
import { LinkButton } from '../ui/LinkButton';
import { StatusBadge } from '../ui/StatusBadge';

interface AppointmentListItemProps {
  appointment: PatientAppointment;
  variant?: 'full' | 'compact';
  onCancel?: (a: PatientAppointment) => void;
}

export function AppointmentListItem({ appointment: a, variant = 'full', onCancel }: AppointmentListItemProps) {
  const date = parseISO(a.date);
  const upcoming = isUpcoming(a);
  const LocationIcon = a.consultType === 'online' ? VideoIcon : MapPinIcon;
  const bookAgain = `/app/book?doctor=${a.doctorId}`;

  const dateBlock =
  <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-lg bg-primary-50 text-primary-800" aria-hidden>
      <span className="text-[11px] font-semibold">{format(date, 'MMM')}</span>
      <span className="text-xl font-semibold leading-none tabular-nums">{format(date, 'd')}</span>
    </div>;


  const info =
  <div className="min-w-0 flex-1">
      <div className="flex items-start justify-between gap-2">
        <p className="truncate text-sm font-semibold text-ink-900 sm:text-base">{a.service}</p>
        <StatusBadge status={a.status} />
      </div>
      <p className="truncate text-sm text-ink-600">
        {a.doctor} · {a.specialty}
      </p>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
        <span className="inline-flex items-center gap-1">
          <ClockIcon className="h-3.5 w-3.5" aria-hidden />
          {format(date, 'EEE d MMM')}, {a.time}
        </span>
        <span className="inline-flex items-center gap-1">
          <LocationIcon className="h-3.5 w-3.5" aria-hidden />
          {locationLabel(a)}
        </span>
      </p>
    </div>;


  if (variant === 'compact') {
    return (
      <li className="flex items-center gap-3 py-3">
        <Link to={`/app/appointments/${a.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg" aria-label={`${a.service} with ${a.doctor}, details`}>
          {dateBlock}
          {info}
        </Link>
        {upcoming ?
        <ChevronRightIcon className="h-4 w-4 shrink-0 text-ink-400" aria-hidden /> :

        <LinkButton to={bookAgain} variant="outline" size="sm" className="shrink-0">
            Book again
          </LinkButton>
        }
      </li>);

  }

  return (
    <li className="rounded-card border border-line bg-white p-4 shadow-card">
      <div className="flex gap-4">
        {dateBlock}
        {info}
      </div>
      <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-line pt-3">
        {upcoming ?
        <>
            <Button variant="ghost" size="sm" className="text-danger-700 hover:bg-danger-50 hover:text-danger-700" onClick={() => onCancel?.(a)}>
              Cancel
            </Button>
            <LinkButton to={`/app/appointments/${a.id}/reschedule`} variant="outline" size="sm">
              Reschedule
            </LinkButton>
            <LinkButton to={`/app/appointments/${a.id}`} variant="secondary" size="sm">
              Details
            </LinkButton>
          </> :

        <>
            <LinkButton to={`/app/appointments/${a.id}`} variant="outline" size="sm">
              Details
            </LinkButton>
            <LinkButton to={bookAgain} size="sm" leftIcon={<RotateCcwIcon />}>
              Book again
            </LinkButton>
          </>
        }
      </div>
    </li>);

}