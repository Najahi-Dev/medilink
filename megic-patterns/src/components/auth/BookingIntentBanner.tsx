import React from 'react';
import { CalendarClockIcon } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { describeIntent } from '../../utils/booking';

export function BookingIntentBanner({ message = 'Sign in to book your appointment' }: {message?: string;}) {
  const { intent } = useAuth();
  if (!intent) return null;
  const d = describeIntent(intent);

  return (
    <div role="status" className="mb-6 flex gap-3 rounded-card border border-primary-200 bg-primary-50 p-4">
      {d.doctor ?
      <img src={d.doctor.photo} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover object-top" /> :

      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-primary-600" aria-hidden>
          <CalendarClockIcon className="h-5 w-5" />
        </span>
      }
      <div className="min-w-0">
        <p className="text-sm font-semibold text-ink-900">{message}</p>
        <p className="mt-0.5 text-sm text-ink-700">
          {d.hasSlot ? "We'll hold this slot and bring you straight back to it:" : "We'll continue your search right after:"}
        </p>
        <p className="mt-1 text-sm font-medium text-primary-800">{d.parts.join(' · ')}</p>
      </div>
    </div>);

}