import React from 'react';
import { Link } from 'react-router-dom';
import { CalendarOffIcon } from 'lucide-react';
import { NOW } from '../../../data/clinic';
import { doctorPatients } from '../../../data/doctorPortal';
import { statusMeta } from '../../../data/status';
import type { DoctorAppointment } from '../../../types/doctor';
import { cn } from '../../../utils/cn';
import { endTime, toMinutes } from '../../../utils/doctorSchedule';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/EmptyState';
import { StatusBadge } from '../../ui/StatusBadge';
import { ConsultTypeBadge } from '../ConsultTypeBadge';

interface TodayScheduleProps {
  appointments: DoctorAppointment[];
  onConfirm: (a: DoctorAppointment) => void;
}

export function TodaySchedule({ appointments, onConfirm }: TodayScheduleProps) {
  const nowMin = NOW.getHours() * 60 + NOW.getMinutes();
  const nowLabel = `${String(NOW.getHours()).padStart(2, '0')}:${String(NOW.getMinutes()).padStart(2, '0')}`;
  const nowIndex = appointments.findIndex((a) => toMinutes(a.time) > nowMin);

  return (
    <section className="rounded-card border border-line bg-white shadow-card" aria-labelledby="today-title">
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <div>
          <h2 id="today-title" className="text-base font-semibold text-ink-900">
            Today’s schedule
          </h2>
          <p className="text-sm text-ink-500">MediLink Riverside · Room 3</p>
        </div>
        <Link to="/doctor/appointments?view=calendar&mode=day" className="rounded-md text-sm font-semibold text-primary-700 hover:underline">
          Day view
        </Link>
      </div>

      {appointments.length === 0 ?
      <EmptyState icon={CalendarOffIcon} title="No appointments today" description="Your schedule is clear. New bookings will appear here." /> :

      <ol className="px-3 py-3 sm:px-5">
          {appointments.map((a, i) => {
          const patient = doctorPatients[a.patientId];
          const start = toMinutes(a.time);
          const inProgress = a.status === 'confirmed' && nowMin >= start && nowMin < start + a.duration;
          const past = start + a.duration <= nowMin || a.status === 'completed';
          const cancelled = a.status === 'cancelled';
          return (
            <React.Fragment key={a.id}>
                {i === nowIndex &&
              <li className="flex items-center gap-3 py-1" aria-label={`Current time ${nowLabel}`}>
                    <span className="w-14 text-right text-xs font-semibold tabular-nums text-danger-700">{nowLabel}</span>
                    <span className="h-2 w-2 rounded-full bg-danger-600" aria-hidden />
                    <span className="h-px flex-1 bg-danger-600/40" aria-hidden />
                  </li>
              }
                <li className="flex gap-3">
                  <div className="w-14 shrink-0 pt-3 text-right">
                    <p className={cn('text-sm font-semibold tabular-nums', past ? 'text-ink-500' : 'text-ink-900')}>{a.time}</p>
                    <p className="text-xs tabular-nums text-ink-500">{endTime(a)}</p>
                  </div>
                  <div className="relative flex w-3 shrink-0 justify-center" aria-hidden>
                    <span className="absolute inset-y-0 w-px bg-line" />
                    <span className={cn('relative mt-4 h-3 w-3 rounded-full ring-4 ring-white', statusMeta[a.status].dot)} />
                  </div>
                  <div
                  className={cn(
                    'my-1.5 flex min-w-0 flex-1 flex-col gap-3 rounded-lg border px-4 py-3 sm:flex-row sm:items-center',
                    inProgress ? 'border-primary-300 bg-primary-50' : 'border-transparent',
                    cancelled && 'opacity-60'
                  )}>
                  
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className={cn('truncate text-sm font-semibold text-ink-900', cancelled && 'line-through')}>{patient?.name}</p>
                        {inProgress && <span className="rounded-full bg-primary-600 px-2 py-0.5 text-[11px] font-semibold text-white">In progress</span>}
                      </div>
                      <p className="truncate text-sm text-ink-600">
                        {a.reason} · {a.service}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <ConsultTypeBadge type={a.type} />
                      <StatusBadge status={a.status} />
                      {a.status === 'pending' &&
                    <Button size="sm" variant="secondary" onClick={() => onConfirm(a)}>
                          Confirm
                        </Button>
                    }
                      <Link
                      to={`/doctor/appointments/${a.id}`}
                      className="inline-flex h-9 items-center rounded-lg border border-line-strong bg-white px-3 text-sm font-semibold text-ink-800 transition-colors duration-150 hover:bg-canvas"
                      aria-label={`Open appointment with ${patient?.name} at ${a.time}`}>
                      
                        Open
                      </Link>
                    </div>
                  </div>
                </li>
              </React.Fragment>);

        })}
        </ol>
      }
    </section>);

}