import React from 'react';
import { Link } from 'react-router-dom';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { CalendarIcon, MapPinIcon, VideoIcon } from 'lucide-react';
import { TODAY } from '../../data/clinic';
import { publicDoctors } from '../../data/publicDoctors';
import type { PatientAppointment } from '../../types/medilink';
import { locationLabel } from '../../utils/appointments';
import { StatusBadge } from '../ui/StatusBadge';

export function NextAppointmentCard({ appointment: a, onCancel }: {appointment: PatientAppointment;onCancel: () => void;}) {
  const doctor = publicDoctors.find((d) => d.id === a.doctorId);
  const days = differenceInCalendarDays(parseISO(a.date), TODAY);
  const when = days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`;
  const LocationIcon = a.consultType === 'online' ? VideoIcon : MapPinIcon;
  const action = 'inline-flex h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold transition-colors duration-150';

  return (
    <section aria-label="Next appointment" className="overflow-hidden rounded-card bg-primary-700 text-white shadow-card">
      <div className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-primary-100">Next appointment · {when}</p>
          <StatusBadge status={a.status} />
        </div>
        <div className="mt-4 flex items-center gap-4">
          {doctor && <img src={doctor.photo} alt="" className="h-14 w-14 rounded-full object-cover object-top ring-2 ring-white/25" />}
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold">{a.doctor}</p>
            <p className="truncate text-sm text-primary-100">
              {a.service} · {a.specialty}
            </p>
          </div>
        </div>
        <dl className="mt-5 grid gap-3 rounded-lg bg-white/10 p-4 sm:grid-cols-2">
          <div className="flex items-center gap-3">
            <CalendarIcon className="h-5 w-5 shrink-0 text-primary-200" aria-hidden />
            <div>
              <dt className="sr-only">Date and time</dt>
              <dd className="text-base font-semibold">
                {format(parseISO(a.date), 'EEE, d MMM')} · <span className="tabular-nums">{a.time}</span>
              </dd>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <LocationIcon className="h-5 w-5 shrink-0 text-primary-200" aria-hidden />
            <div className="min-w-0">
              <dt className="sr-only">Location</dt>
              <dd className="truncate text-sm font-medium">{locationLabel(a)}</dd>
            </div>
          </div>
        </dl>
      </div>
      <div className="grid grid-cols-3 gap-2 border-t border-white/15 bg-primary-800 px-4 py-3 sm:flex sm:justify-end sm:px-6">
        <button type="button" onClick={onCancel} className={`${action} text-white hover:bg-white/10`}>
          Cancel
        </button>
        <Link to={`/app/appointments/${a.id}/reschedule`} className={`${action} bg-white/10 text-white hover:bg-white/20`}>
          Reschedule
        </Link>
        <Link to={`/app/appointments/${a.id}`} className={`${action} bg-white text-primary-800 hover:bg-primary-50`}>
          Details
        </Link>
      </div>
    </section>);

}