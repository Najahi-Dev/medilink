import React, { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { ArrowRightIcon, CalendarClockIcon } from 'lucide-react';
import { doctors } from '../../../data/clinic';
import { getSlotsForDate, isDateUnavailable } from '../../../utils/schedule';
import { notify } from '../../../utils/notify';
import { Avatar } from '../../ui/Avatar';
import { Button } from '../../ui/Button';
import { Calendar } from '../../ui/Calendar';
import { Select } from '../../ui/Select';
import { SlotLegend } from '../../ui/SlotLegend';
import { TimeSlotGrid } from '../../ui/TimeSlotGrid';
import { DocSection } from '../DocSection';
import { Specimen } from '../Specimen';

export function SchedulingSection() {
  const [doctorId, setDoctorId] = useState('d1');
  const [date, setDate] = useState<Date>(new Date(2026, 10, 11));
  const [time, setTime] = useState<string | null>('09:30');
  const groups = useMemo(() => getSlotsForDate(date), [date]);
  const doctor = doctors.find((d) => d.value === doctorId) ?? doctors[0];

  return (
    <DocSection
      id="scheduling"
      title="Date & time slots"
      description="Inline calendar plus a slot grid grouped by part of day. Four slot states, each distinguishable without colour: fill, strike-through, dashed outline and check mark.">
      
      <Specimen title="Slot picker" description="Booked and unavailable slots are disabled and announced to screen readers." bare>
        <div className="rounded-card border border-line bg-white shadow-card">
          <div className="flex flex-col gap-4 border-b border-line p-5 md:flex-row md:items-end md:justify-between">
            <div className="flex items-center gap-3">
              <Avatar initials={doctor.initials} size="lg" />
              <div>
                <p className="text-base font-semibold text-ink-900">{doctor.label}</p>
                <p className="text-sm text-ink-600">
                  {doctor.specialty} · {doctor.branch} · {doctor.duration}
                </p>
              </div>
            </div>
            <Select
              label="Doctor"
              hideLabel
              options={doctors}
              value={doctorId}
              onChange={(v) => {
                setDoctorId(v);
                setTime(null);
              }}
              className="md:w-72" />
            
          </div>

          <div className="grid lg:grid-cols-[360px_1fr]">
            <div className="flex justify-center border-b border-line p-5 lg:border-b-0 lg:border-r">
              <Calendar
                selected={date}
                isDisabled={isDateUnavailable}
                onSelect={(d) => {
                  setDate(d);
                  setTime(null);
                }} />
              
            </div>
            <div className="p-5">
              <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h4 className="text-base font-semibold text-ink-900">{format(date, 'EEEE, d MMMM')}</h4>
                <SlotLegend />
              </div>
              <TimeSlotGrid groups={groups} selected={time} onSelect={setTime} />
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-b-card border-t border-line bg-canvas px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2 text-sm text-ink-700" aria-live="polite">
              <CalendarClockIcon className="h-4 w-4 text-primary-600" aria-hidden />
              {time ?
              <span>
                  <span className="font-semibold text-ink-900">
                    {format(date, 'EEE d MMM')} · {time}
                  </span>{' '}
                  with {doctor.label}
                </span> :

              'Select a time to continue'
              }
            </p>
            <Button
              disabled={!time}
              rightIcon={<ArrowRightIcon />}
              onClick={() =>
              notify({
                tone: 'success',
                title: 'Slot held for 10 minutes',
                description: `${format(date, 'EEE d MMM')} at ${time} with ${doctor.label}. Confirm to secure it.`
              })
              }>
              
              Continue
            </Button>
          </div>
        </div>
      </Specimen>
    </DocSection>);

}