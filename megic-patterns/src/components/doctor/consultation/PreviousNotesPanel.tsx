import React from 'react';
import { format, parseISO } from 'date-fns';
import { FileClockIcon, PillIcon } from 'lucide-react';
import { previousNotes } from '../../../data/doctorPortal';

export function PreviousNotesPanel({ patientKey, excludeDate }: {patientKey: string;excludeDate: string;}) {
  const notes = previousNotes.filter((n) => n.patientId === patientKey && n.date !== excludeDate).sort((a, b) => b.date.localeCompare(a.date));
  return (
    <section className="rounded-card border border-line bg-white shadow-card" aria-labelledby="prev-title">
      <h2 id="prev-title" className="border-b border-line px-5 py-4 text-base font-semibold text-ink-900">
        Previous notes
      </h2>
      {notes.length === 0 ?
      <div className="flex flex-col items-center px-5 py-8 text-center">
          <FileClockIcon className="h-6 w-6 text-ink-400" aria-hidden />
          <p className="mt-2 text-sm font-medium text-ink-800">No previous notes</p>
          <p className="text-xs text-ink-500">This is the patient’s first recorded visit at MediLink.</p>
        </div> :

      <ol className="max-h-[560px] divide-y divide-line overflow-y-auto">
          {notes.map((n) =>
        <li key={n.id} className="px-5 py-4">
              <p className="text-xs font-medium text-ink-500">
                {format(parseISO(n.date), 'd MMM yyyy')} · {n.doctor}
              </p>
              <p className="mt-0.5 text-sm font-semibold text-ink-900">{n.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-700">{n.summary}</p>
              {n.medicines.length > 0 &&
          <ul className="mt-2 space-y-1">
                  {n.medicines.map((m) =>
            <li key={m} className="flex gap-2 text-xs text-ink-600">
                      <PillIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary-600" aria-hidden />
                      {m}
                    </li>
            )}
                </ul>
          }
            </li>
        )}
        </ol>
      }
    </section>);

}