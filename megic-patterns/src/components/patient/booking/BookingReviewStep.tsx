import React from 'react';
import { format, parseISO } from 'date-fns';
import { BuildingIcon, CheckIcon, CreditCardIcon } from 'lucide-react';
import { CANCELLATION_POLICY } from '../../../data/patientPortal';
import type { BookingFlow, PayMethod } from '../../../hooks/useBookingFlow';
import { cn } from '../../../utils/cn';
import { Checkbox } from '../../ui/Checkbox';

const payOptions: {id: PayMethod;title: string;detail: string;icon: typeof CreditCardIcon;}[] = [
{ id: 'clinic', title: 'Pay at the clinic', detail: 'Cash or card on the day. Confirmed by the clinic within 2 hours.', icon: BuildingIcon },
{ id: 'online', title: 'Pay online now', detail: 'Instant confirmation and faster check-in.', icon: CreditCardIcon }];


export function BookingReviewStep({ flow }: {flow: BookingFlow;}) {
  const rows: [string, string, number][] = [
  ['Doctor', `${flow.doctor.name} · ${flow.doctor.specialization}`, 0],
  ['Date & time', `${format(parseISO(flow.date), 'EEE, d MMM yyyy')} · ${flow.time}`, 0],
  ['Where', flow.consultType === 'online' ? 'Online video consultation' : flow.doctor.branch, 1],
  ['Reason', flow.reason, 1]];

  if (flow.notes) rows.push(['Notes', flow.notes, 1]);
  if (flow.files.length) rows.push(['Attachments', flow.files.map((f) => f.name).join(', '), 1]);

  return (
    <div className="space-y-6">
      <dl className="divide-y divide-line rounded-lg border border-line">
        {rows.map(([label, value, stepIndex]) =>
        <div key={label} className="flex items-start gap-3 px-4 py-3 text-sm">
            <dt className="w-28 shrink-0 text-ink-500">{label}</dt>
            <dd className="min-w-0 flex-1 font-medium text-ink-900">{value}</dd>
            <button type="button" onClick={() => flow.setStep(stepIndex)} className="shrink-0 rounded-md text-sm font-semibold text-primary-700 hover:underline" aria-label={`Edit ${label}`}>
              Edit
            </button>
          </div>
        )}
      </dl>

      <div>
        <h3 className="text-sm font-semibold text-ink-900">Fee</h3>
        <dl className="mt-2 space-y-2 rounded-lg bg-canvas p-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-ink-600">Consultation fee ({flow.consultType === 'online' ? 'online' : 'in-person'})</dt>
            <dd className="font-medium tabular-nums text-ink-900">{flow.fee}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ink-600">Booking fee</dt>
            <dd className="font-medium text-ink-900">Free</dd>
          </div>
          <div className="flex justify-between border-t border-line pt-2 text-base">
            <dt className="font-semibold text-ink-900">Total</dt>
            <dd className="font-semibold tabular-nums text-ink-900">{flow.fee}</dd>
          </div>
        </dl>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-ink-900">How would you like to pay?</legend>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {payOptions.map((o) => {
            const selected = flow.payMethod === o.id;
            const Icon = o.icon;
            return (
              <label
                key={o.id}
                className={cn(
                  'flex cursor-pointer gap-3 rounded-card border p-4 transition-colors duration-150 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-primary-500/25',
                  selected ? 'border-primary-600 bg-primary-50' : 'border-line-strong hover:border-ink-300'
                )}>
                
                <input type="radio" name="pay" checked={selected} onChange={() => flow.setPayMethod(o.id)} className="sr-only" />
                <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', selected ? 'text-primary-600' : 'text-ink-400')} aria-hidden />
                <span className="flex-1">
                  <span className="block text-sm font-semibold text-ink-900">{o.title}</span>
                  <span className="block text-xs text-ink-600">{o.detail}</span>
                </span>
                <span className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-full border-2', selected ? 'border-primary-600 bg-primary-600 text-white' : 'border-line-strong')} aria-hidden>
                  {selected && <CheckIcon className="h-3 w-3" strokeWidth={3} />}
                </span>
              </label>);

          })}
        </div>
      </fieldset>

      <div className="rounded-lg border border-line p-4">
        <p className="text-sm font-semibold text-ink-900">Cancellation policy</p>
        <p className="mt-1 text-sm text-ink-600">{CANCELLATION_POLICY}</p>
        <div className="mt-3">
          <Checkbox checked={flow.policyAccepted} onChange={flow.setPolicyAccepted} error={flow.errors.policy || undefined} label="I’ve read and accept the cancellation policy" />
        </div>
      </div>
    </div>);

}