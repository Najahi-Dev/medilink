import React, { useState } from 'react';
import { format } from 'date-fns';
import { CalendarCheck2Icon, Trash2Icon } from 'lucide-react';
import { TODAY } from '../../../data/clinic';
import { useDoctorData } from '../../../contexts/DoctorDataContext';
import { formatBlockRange, isActive, isDateBlocked, TODAY_KEY } from '../../../utils/doctorSchedule';
import { notify } from '../../../utils/notify';
import { Calendar } from '../../ui/Calendar';
import { ConfirmDialog } from '../../ui/ConfirmDialog';

export function BlockedPeriodsCard() {
  const { blocks, appointments, removeBlock } = useDoctorData();
  const [selected, setSelected] = useState<Date>(TODAY);
  const [removing, setRemoving] = useState<string | null>(null);
  const upcoming = blocks.filter((b) => b.to >= TODAY_KEY);
  const hit = isDateBlocked(selected, blocks);
  const target = blocks.find((b) => b.id === removing);

  return (
    <section className="rounded-card border border-line bg-white shadow-card" aria-labelledby="blocked-title">
      <div className="border-b border-line px-5 py-4">
        <h2 id="blocked-title" className="text-base font-semibold text-ink-900">
          Blocked periods
        </h2>
        <p className="text-sm text-ink-500">{upcoming.length} upcoming</p>
      </div>
      <div className="grid gap-6 p-5 md:grid-cols-[auto_minmax(0,1fr)]">
        <div>
          <Calendar
            selected={selected}
            onSelect={setSelected}
            getDayMarker={(d) => {
              if (isDateBlocked(d, blocks)) return 'blocked';
              const k = format(d, 'yyyy-MM-dd');
              return appointments.some((a) => a.date === k && isActive(a)) ? 'busy' : undefined;
            }} />
          
          <p className="mt-3 text-sm text-ink-600" aria-live="polite">
            <span className="font-semibold text-ink-900">{format(selected, 'EEE d MMM')}:</span> {hit ? `${hit.reason}${hit.allDay ? '' : `, ${hit.startTime}–${hit.endTime}`}` : 'Not blocked'}
          </p>
        </div>

        {upcoming.length === 0 ?
        <div className="flex flex-col items-center justify-center rounded-lg bg-canvas px-4 py-8 text-center">
            <CalendarCheck2Icon className="h-6 w-6 text-ink-400" aria-hidden />
            <p className="mt-2 text-sm font-medium text-ink-800">No blocked time</p>
            <p className="text-xs text-ink-500">You’re available on every working day.</p>
          </div> :

        <ul className="space-y-2 self-start" aria-label="Upcoming blocked periods">
            {upcoming.map((b) =>
          <li key={b.id} className="flex items-start gap-3 rounded-lg border border-line px-4 py-3">
                <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-cancelled-dot" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink-900">{b.reason}</p>
                  <p className="text-sm text-ink-600">{formatBlockRange(b)}</p>
                  {b.note && <p className="mt-0.5 truncate text-xs text-ink-500">{b.note}</p>}
                </div>
                <button
              type="button"
              onClick={() => setRemoving(b.id)}
              aria-label={`Remove ${b.reason}, ${formatBlockRange(b)}`}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-ink-500 transition-colors duration-150 hover:bg-danger-50 hover:text-danger-700">
              
                  <Trash2Icon className="h-4 w-4" />
                </button>
              </li>
          )}
          </ul>
        }
      </div>

      <ConfirmDialog
        open={Boolean(target)}
        onClose={() => setRemoving(null)}
        tone="danger"
        title="Remove this block?"
        description={target ? `${target.reason}, ${formatBlockRange(target)}. These slots will open for booking again.` : ''}
        confirmLabel="Remove block"
        onConfirm={() => {
          if (target) {
            removeBlock(target.id);
            notify({ tone: 'success', title: 'Block removed', description: 'Slots are bookable again.' });
          }
        }} />
      
    </section>);

}