import React, { useState } from 'react';
import { CopyIcon } from 'lucide-react';
import { branches } from '../../../data/clinic';
import { scheduleTypeOptions, slotDurationOptions } from '../../../data/doctorPortal';
import { useDoctorData } from '../../../contexts/DoctorDataContext';
import type { ScheduleType, WeeklyDay } from '../../../types/doctor';
import { cn } from '../../../utils/cn';
import { toMinutes } from '../../../utils/doctorSchedule';
import { notify } from '../../../utils/notify';
import { wait } from '../../../utils/wait';
import { Button } from '../../ui/Button';
import { Select } from '../../ui/Select';
import { Switch } from '../../ui/Switch';

const clinicOptions = branches.map((b) => ({ value: b.value, label: b.label.replace('MediLink ', '') }));

function slotCount(d: WeeklyDay) {
  const brk = d.breakStart && d.breakEnd ? toMinutes(d.breakEnd) - toMinutes(d.breakStart) : 0;
  return Math.max(0, Math.floor((toMinutes(d.end) - toMinutes(d.start) - brk) / d.slot));
}

function validateDay(d: WeeklyDay) {
  if (!d.enabled) return '';
  if (toMinutes(d.end) <= toMinutes(d.start)) return 'End time must be after start.';
  if (d.breakStart || d.breakEnd) {
    if (!d.breakStart || !d.breakEnd) return 'Set both break times or clear them.';
    if (toMinutes(d.breakStart) < toMinutes(d.start) || toMinutes(d.breakEnd) > toMinutes(d.end) || toMinutes(d.breakEnd) <= toMinutes(d.breakStart)) return 'Break must sit inside working hours.';
  }
  return '';
}

function TimeField({ label, value, onChange, disabled }: {label: string;value: string;onChange: (v: string) => void;disabled?: boolean;}) {
  return (
    <input
      type="time"
      aria-label={label}
      value={value}
      step={900}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className="h-11 w-full min-w-0 rounded-lg border border-line-strong bg-white px-2.5 text-sm tabular-nums text-ink-900 focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-500/15 disabled:bg-canvas disabled:text-ink-400" />);


}

export function WeeklySchedule() {
  const { weekly, setWeekly } = useDoctorData();
  const [days, setDays] = useState<WeeklyDay[]>(weekly);
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(days) !== JSON.stringify(weekly);
  const errors = days.map(validateDay);
  const hasErrors = errors.some(Boolean);

  const update = (i: number, patch: Partial<WeeklyDay>) => setDays((list) => list.map((d, j) => j === i ? { ...d, ...patch } : d));

  const copyMonday = () => {
    const m = days[0];
    setDays((list) => list.map((d, i) => i > 0 && i < 5 ? { ...m, day: d.day, enabled: true } : d));
  };

  const save = async () => {
    setSaving(true);
    await wait(700);
    setWeekly(days);
    setSaving(false);
    notify({ tone: 'success', title: 'Weekly schedule saved', description: 'Applies to new bookings from tomorrow. Existing appointments are unchanged.' });
  };

  const totalSlots = days.filter((d) => d.enabled).reduce((s, d) => s + slotCount(d), 0);

  return (
    <section className="rounded-card border border-line bg-white shadow-card" aria-labelledby="weekly-title">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 id="weekly-title" className="text-base font-semibold text-ink-900">
            Weekly schedule
          </h2>
          <p className="text-sm text-ink-500">{totalSlots} bookable slots per week</p>
        </div>
        <Button variant="ghost" size="sm" leftIcon={<CopyIcon />} onClick={copyMonday}>
          Copy Monday to weekdays
        </Button>
      </div>

      <div className="hidden grid-cols-[150px_repeat(2,minmax(0,92px))_minmax(0,190px)_minmax(0,110px)_minmax(0,1fr)_minmax(0,1fr)] gap-3 border-b border-line bg-canvas px-5 py-2.5 text-xs font-semibold text-ink-500 2xl:grid" aria-hidden>
        <span>Day</span>
        <span>Start</span>
        <span>End</span>
        <span>Break</span>
        <span>Slot</span>
        <span>Consultation type</span>
        <span>Clinic</span>
      </div>

      <ul className="divide-y divide-line">
        {days.map((d, i) =>
        <li key={d.day} className={cn('px-5 py-4', !d.enabled && 'bg-canvas/50')}>
            <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-[150px_repeat(2,minmax(0,92px))_minmax(0,190px)_minmax(0,110px)_minmax(0,1fr)_minmax(0,1fr)] 2xl:items-center">
              <div className="flex items-center justify-between gap-3 sm:col-span-2 2xl:col-span-1">
                <Switch checked={d.enabled} onChange={(v) => update(i, { enabled: v })} label={d.day} description={d.enabled ? `${slotCount(d)} slots` : 'Not available'} />
              </div>
              {d.enabled ?
            <>
                  <div className="grid grid-cols-2 gap-3 sm:col-span-2 2xl:col-span-2">
                    <label className="text-xs text-ink-500 2xl:sr-only">
                      Start
                      <TimeField label={`${d.day} start`} value={d.start} onChange={(v) => update(i, { start: v })} />
                    </label>
                    <label className="text-xs text-ink-500 2xl:sr-only">
                      End
                      <TimeField label={`${d.day} end`} value={d.end} onChange={(v) => update(i, { end: v })} />
                    </label>
                  </div>
                  <div className="sm:col-span-2 2xl:col-span-1">
                    <span className="text-xs text-ink-500 2xl:sr-only">Break</span>
                    <div className="flex items-center gap-1.5">
                      <TimeField label={`${d.day} break start`} value={d.breakStart} onChange={(v) => update(i, { breakStart: v })} />
                      <span className="text-ink-400" aria-hidden>
                        –
                      </span>
                      <TimeField label={`${d.day} break end`} value={d.breakEnd} onChange={(v) => update(i, { breakEnd: v })} />
                    </div>
                  </div>
                  <Select label={`${d.day} slot duration`} hideLabel options={slotDurationOptions} value={String(d.slot)} onChange={(v) => update(i, { slot: Number(v) })} />
                  <Select label={`${d.day} consultation type`} hideLabel options={scheduleTypeOptions} value={d.type} onChange={(v) => update(i, { type: v as ScheduleType })} />
                  <Select label={`${d.day} clinic`} hideLabel options={clinicOptions} value={d.clinic} onChange={(v) => update(i, { clinic: v })} />
                </> :

            <p className="self-center text-sm text-ink-500 sm:col-span-2 2xl:col-span-6">Patients can’t book on {d.day}s.</p>
            }
            </div>
            {errors[i] &&
          <p className="mt-2 text-xs font-medium text-danger-700" role="alert">
                {errors[i]}
              </p>
          }
          </li>
        )}
      </ul>

      <div className="flex flex-col-reverse gap-2 rounded-b-card border-t border-line bg-canvas px-5 py-3 sm:flex-row sm:items-center sm:justify-end">
        <p className="text-xs text-ink-500 sm:mr-auto">{dirty ? 'Unsaved changes. Existing appointments won’t move.' : 'All changes saved'}</p>
        <Button variant="ghost" disabled={!dirty || saving} onClick={() => setDays(weekly)}>
          Discard
        </Button>
        <Button disabled={!dirty || hasErrors} loading={saving} onClick={save}>
          Save schedule
        </Button>
      </div>
    </section>);

}