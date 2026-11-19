import React from 'react';
import { format, parseISO } from 'date-fns';
import { doctors } from '../../../data/clinic';
import type { BookingFlow } from '../../../hooks/useBookingFlow';
import { Alert } from '../../ui/Alert';
import { Select } from '../../ui/Select';
import { SlotLegend } from '../../ui/SlotLegend';
import { TimeSlotGrid } from '../../ui/TimeSlotGrid';
import { DateStrip } from '../DateStrip';

export function BookingSlotStep({ flow }: {flow: BookingFlow;}) {
  return (
    <div className="space-y-5">
      {flow.keptFromLogin && flow.time &&
      <Alert tone="success" title="We kept your slot">
          {flow.doctor.name}, {format(parseISO(flow.date), 'EEE d MMM')} at {flow.time} is held for you. Continue when ready.
        </Alert>
      }
      <Select label="Doctor" options={doctors} value={flow.doctorId} onChange={flow.setDoctorId} />
      <div>
        <p className="mb-2 text-sm font-medium text-ink-800">Date</p>
        <DateStrip selected={parseISO(flow.date)} onSelect={(d) => flow.setDate(format(d, 'yyyy-MM-dd'))} />
      </div>
      <div>
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-semibold text-ink-900">{format(parseISO(flow.date), 'EEEE, d MMMM')}</p>
          <SlotLegend />
        </div>
        <TimeSlotGrid groups={flow.groups} selected={flow.time} onSelect={flow.setTime} />
        {flow.errors.time &&
        <p className="mt-3 text-sm font-medium text-danger-700" role="alert">
            {flow.errors.time}
          </p>
        }
      </div>
    </div>);

}