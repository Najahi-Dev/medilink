import React from 'react';
import { CheckIcon, XIcon } from 'lucide-react';
import type { PatientAppointment } from '../../types/medilink';
import { buildTimeline } from '../../utils/appointments';
import { cn } from '../../utils/cn';

export function AppointmentTimeline({ appointment }: {appointment: PatientAppointment;}) {
  const steps = buildTimeline(appointment);
  return (
    <ol aria-label="Appointment status">
      {steps.map((s, i) =>
      <li key={s.label} className="relative flex gap-3 pb-6 last:pb-0" aria-current={s.state === 'current' ? 'step' : undefined}>
          {i < steps.length - 1 &&
        <span className={cn('absolute left-[13px] top-7 h-[calc(100%-28px)] w-0.5 rounded-full', s.state === 'done' ? 'bg-primary-600' : 'bg-line')} aria-hidden />
        }
          <span
          className={cn(
            'relative grid h-7 w-7 shrink-0 place-items-center rounded-full',
            s.state === 'done' && 'bg-primary-600 text-white',
            s.state === 'current' && 'border-2 border-primary-600 bg-white',
            s.state === 'upcoming' && 'border border-line-strong bg-white',
            s.state === 'stopped' && (s.label === 'Cancelled' ? 'bg-danger-600 text-white' : 'bg-noshow-dot text-white')
          )}
          aria-hidden>
          
            {s.state === 'done' && <CheckIcon className="h-4 w-4" strokeWidth={3} />}
            {s.state === 'current' && <span className="h-2.5 w-2.5 rounded-full bg-primary-600" />}
            {s.state === 'stopped' && <XIcon className="h-4 w-4" strokeWidth={3} />}
          </span>
          <div className="pt-0.5">
            <p className={cn('text-sm font-semibold', s.state === 'upcoming' ? 'text-ink-500' : 'text-ink-900')}>{s.label}</p>
            <p className="text-sm text-ink-600">{s.detail}</p>
          </div>
        </li>
      )}
    </ol>);

}