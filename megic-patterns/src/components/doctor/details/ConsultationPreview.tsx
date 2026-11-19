import React from 'react';
import { format, parseISO } from 'date-fns';
import { EyeIcon, EyeOffIcon } from 'lucide-react';
import type { DoctorConsultation } from '../../../types/doctor';

export function ConsultationPreview({ record }: {record: DoctorConsultation;}) {
  const rows = record.prescriptions.filter((p) => p.medicine.trim());
  return (
    <div className="space-y-5 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className={record.submitted ? 'rounded-full bg-completed-bg px-2.5 py-0.5 text-xs font-semibold text-completed-fg' : 'rounded-full bg-pending-bg px-2.5 py-0.5 text-xs font-semibold text-pending-fg'}>
          {record.submitted ? 'Submitted' : 'Draft'}
        </span>
        <span className="inline-flex items-center gap-1 text-xs text-ink-500">
          {record.visibleToPatient ? <EyeIcon className="h-3.5 w-3.5" aria-hidden /> : <EyeOffIcon className="h-3.5 w-3.5" aria-hidden />}
          {record.visibleToPatient ? 'Visible to patient' : 'Hidden from patient'}
        </span>
        <span className="text-xs text-ink-500">· Updated {record.updatedAt}</span>
      </div>
      <div>
        <h3 className="font-semibold text-ink-900">Findings / diagnosis</h3>
        <p className="mt-1 leading-relaxed text-ink-700">{record.findings || '—'}</p>
      </div>
      <div>
        <h3 className="font-semibold text-ink-900">Advice and notes</h3>
        <p className="mt-1 leading-relaxed text-ink-700">{record.advice || '—'}</p>
      </div>
      {rows.length > 0 &&
      <div>
          <h3 className="font-semibold text-ink-900">Prescription</h3>
          <ul className="mt-2 divide-y divide-line rounded-lg border border-line">
            {rows.map((p) =>
          <li key={p.id} className="flex flex-wrap justify-between gap-2 px-3 py-2.5">
                <span className="font-medium text-ink-900">
                  {p.medicine} {p.dose}
                </span>
                <span className="text-ink-600">
                  {p.frequency} · {p.duration}
                </span>
              </li>
          )}
          </ul>
        </div>
      }
      {(record.tests.length > 0 || record.followUp) &&
      <dl className="grid gap-4 sm:grid-cols-2">
          {record.tests.length > 0 &&
        <div>
              <dt className="font-semibold text-ink-900">Tests ordered</dt>
              <dd className="mt-1 text-ink-700">{record.tests.join(', ')}</dd>
            </div>
        }
          {record.followUp && record.followUpDate &&
        <div>
              <dt className="font-semibold text-ink-900">Follow-up</dt>
              <dd className="mt-1 text-ink-700">{format(parseISO(record.followUpDate), 'EEEE, d MMMM yyyy')}</dd>
            </div>
        }
        </dl>
      }
    </div>);

}