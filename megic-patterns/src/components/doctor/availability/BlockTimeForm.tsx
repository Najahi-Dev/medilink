import React, { useState } from 'react';
import { format } from 'date-fns';
import { CalendarOffIcon } from 'lucide-react';
import { TODAY } from '../../../data/clinic';
import { blockReasonOptions } from '../../../data/doctorPortal';
import type { BlockedPeriod } from '../../../types/doctor';
import { toMinutes } from '../../../utils/doctorSchedule';
import { Button } from '../../ui/Button';
import { DatePicker } from '../../ui/DatePicker';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';
import { Switch } from '../../ui/Switch';
import { Textarea } from '../../ui/Textarea';

interface Props {
  onSubmit: (block: BlockedPeriod) => void;
  resetKey: number;
}

export function BlockTimeForm({ onSubmit, resetKey }: Props) {
  return <BlockTimeFormInner key={resetKey} onSubmit={onSubmit} />;
}

function BlockTimeFormInner({ onSubmit }: {onSubmit: (block: BlockedPeriod) => void;}) {
  const [from, setFrom] = useState<Date | null>(null);
  const [to, setTo] = useState<Date | null>(null);
  const [allDay, setAllDay] = useState(true);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('12:30');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!from) found.from = 'Choose a start date.';
    if (from && to && to < from) found.to = 'End date can’t be before the start date.';
    if (!allDay && toMinutes(endTime) <= toMinutes(startTime)) found.time = 'End time must be after start time.';
    if (!reason) found.reason = 'Choose a reason.';
    setErrors(found);
    if (Object.keys(found).length || !from) return;
    onSubmit({
      id: `bl-${Date.now()}`,
      from: format(from, 'yyyy-MM-dd'),
      to: format(to ?? from, 'yyyy-MM-dd'),
      allDay,
      startTime: allDay ? '' : startTime,
      endTime: allDay ? '' : endTime,
      reason,
      note: note.trim()
    });
  };

  return (
    <form onSubmit={submit} noValidate className="rounded-card border border-line bg-white p-5 shadow-card" aria-labelledby="block-title">
      <h2 id="block-title" className="text-base font-semibold text-ink-900">
        Block time or add leave
      </h2>
      <p className="text-sm text-ink-500">Patients can’t book blocked time. We’ll check for existing bookings first.</p>
      <div className="mt-5 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <DatePicker label="From *" value={from} onChange={(d) => {setFrom(d);setErrors((x) => ({ ...x, from: '' }));}} isDisabled={(d) => d < TODAY} />
            {errors.from && <p className="mt-1.5 text-xs font-medium text-danger-700">{errors.from}</p>}
          </div>
          <div>
            <DatePicker label="To" value={to} onChange={(d) => {setTo(d);setErrors((x) => ({ ...x, to: '' }));}} isDisabled={(d) => d < (from ?? TODAY)} placeholder="Same day" />
            {errors.to && <p className="mt-1.5 text-xs font-medium text-danger-700">{errors.to}</p>}
          </div>
        </div>
        <Switch checked={allDay} onChange={setAllDay} label="All day" description={allDay ? 'Blocks every slot on these days.' : 'Only the hours below are blocked.'} />
        {!allDay &&
        <div>
            <div className="grid grid-cols-2 gap-4">
              <Input label="Start time" type="time" step={900} value={startTime} onChange={(e) => setStartTime(e.target.value)} />
              <Input label="End time" type="time" step={900} value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </div>
            {errors.time && <p className="mt-1.5 text-xs font-medium text-danger-700">{errors.time}</p>}
          </div>
        }
        <div>
          <Select label="Reason *" options={blockReasonOptions} value={reason} onChange={(v) => {setReason(v);setErrors((x) => ({ ...x, reason: '' }));}} placeholder="Select a reason" />
          {errors.reason && <p className="mt-1.5 text-xs font-medium text-danger-700">{errors.reason}</p>}
        </div>
        <Textarea label="Note (optional)" rows={2} maxLength={160} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Only visible to clinic staff" />
        <Button type="submit" leftIcon={<CalendarOffIcon />} className="w-full sm:w-auto">
          Block time
        </Button>
      </div>
    </form>);

}