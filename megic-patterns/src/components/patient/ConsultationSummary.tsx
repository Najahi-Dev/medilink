import React from 'react';
import { CalendarClockIcon, CircleCheckIcon, PillIcon } from 'lucide-react';
import type { ConsultationRecord } from '../../types/medilink';
import { LinkButton } from '../ui/LinkButton';

export function ConsultationSummary({ record, doctorId }: {record: ConsultationRecord;doctorId: string;}) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-semibold text-ink-900">Visit summary</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-700">{record.summary}</p>
      </div>
      {record.advice.length > 0 &&
      <div>
          <h3 className="text-sm font-semibold text-ink-900">Doctor’s advice</h3>
          <ul className="mt-2 space-y-2">
            {record.advice.map((tip) =>
          <li key={tip} className="flex gap-2.5 text-sm text-ink-700">
                <CircleCheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-success-600" aria-hidden />
                {tip}
              </li>
          )}
          </ul>
        </div>
      }
      <div>
        <h3 className="text-sm font-semibold text-ink-900">Prescriptions</h3>
        {record.prescriptions.length === 0 ?
        <p className="mt-1.5 text-sm text-ink-500">No medication prescribed at this visit.</p> :

        <ul className="mt-2 divide-y divide-line rounded-lg border border-line">
            {record.prescriptions.map((p) =>
          <li key={p.name} className="flex items-start gap-3 px-4 py-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary-50 text-primary-600" aria-hidden>
                  <PillIcon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink-900">{p.name}</p>
                  <p className="text-sm text-ink-600">{p.dosage}</p>
                </div>
                <span className="whitespace-nowrap text-xs font-medium text-ink-500">{p.duration}</span>
              </li>
          )}
          </ul>
        }
      </div>
      {record.followUp &&
      <div className="flex flex-col gap-3 rounded-lg border border-primary-200 bg-primary-50 p-4 sm:flex-row sm:items-center">
          <CalendarClockIcon className="h-5 w-5 shrink-0 text-primary-600" aria-hidden />
          <div className="flex-1">
            <p className="text-sm font-semibold text-ink-900">Follow-up</p>
            <p className="text-sm text-ink-700">{record.followUp}</p>
          </div>
          <LinkButton to={`/app/book?doctor=${doctorId}`} size="sm">
            Book follow-up
          </LinkButton>
        </div>
      }
    </div>);

}