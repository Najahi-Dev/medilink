import React, { useState } from 'react';
import { ArrowLeftIcon, ArrowRightIcon } from 'lucide-react';
import { patientAppointments } from '../../../data/appointments';
import { Button } from '../../ui/Button';
import { StatusBadge } from '../../ui/StatusBadge';
import { Stepper } from '../../ui/Stepper';
import { Tabs } from '../../ui/Tabs';
import { DocSection } from '../DocSection';
import { Specimen } from '../Specimen';

const bookingSteps = [
{ label: 'Branch', description: 'MediLink Riverside' },
{ label: 'Service', description: 'Echocardiogram' },
{ label: 'Doctor', description: 'Dr. Amelia Hart' },
{ label: 'Date & time', description: 'Choose a slot' },
{ label: 'Confirm', description: 'Review & pay deposit' }];


const tabFilters: Record<string, (s: string) => boolean> = {
  upcoming: (s) => s === 'confirmed' || s === 'pending',
  past: (s) => s === 'completed' || s === 'noShow',
  cancelled: (s) => s === 'cancelled'
};

export function NavigationSection() {
  const [tab, setTab] = useState('upcoming');
  const [view, setView] = useState('week');
  const [step, setStep] = useState(3);

  const count = (key: string) => patientAppointments.filter((a) => tabFilters[key](a.status)).length;
  const visible = patientAppointments.filter((a) => tabFilters[tab](a.status));

  return (
    <DocSection
      id="navigation"
      title="Tabs & stepper"
      description="Underline tabs switch between views of the same list; segmented controls switch display mode. The stepper is reserved for the five-step booking flow.">
      
      <div className="grid gap-10 xl:grid-cols-[1.4fr_1fr]">
        <Specimen title="Underline tabs" description="With counts. Arrow keys move between tabs.">
          <Tabs
            ariaLabel="My appointments"
            value={tab}
            onChange={setTab}
            tabs={[
            { id: 'upcoming', label: 'Upcoming', count: count('upcoming') },
            { id: 'past', label: 'Past', count: count('past') },
            { id: 'cancelled', label: 'Cancelled', count: count('cancelled') }]
            } />
          
          <ul className="mt-2 divide-y divide-line" role="tabpanel">
            {visible.map((a) =>
            <li key={a.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink-900">{a.service}</p>
                  <p className="truncate text-xs text-ink-500">
                    {a.doctor} · {a.date}, {a.time}
                  </p>
                </div>
                <StatusBadge status={a.status} />
              </li>
            )}
          </ul>
        </Specimen>
        <Specimen title="Segmented control" description="For calendar range and chart period toggles.">
          <Tabs
            variant="segmented"
            ariaLabel="Calendar view"
            value={view}
            onChange={setView}
            tabs={[
            { id: 'day', label: 'Day' },
            { id: 'week', label: 'Week' },
            { id: 'month', label: 'Month' }]
            } />
          
          <p className="mt-4 text-sm text-ink-600">
            Showing the <span className="font-semibold text-ink-900">{view}</span> view for Dr. Amelia Hart.
          </p>
        </Specimen>
      </div>

      <Specimen title="Booking stepper" description="Completed steps show a check, the current step is outlined. On phones it collapses to a progress bar plus the next step.">
        <Stepper steps={bookingSteps} current={step} />
        <div className="mt-6 flex justify-between border-t border-line pt-5">
          <Button variant="outline" leftIcon={<ArrowLeftIcon />} onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
            Back
          </Button>
          <Button rightIcon={<ArrowRightIcon />} onClick={() => setStep((s) => Math.min(bookingSteps.length - 1, s + 1))} disabled={step === bookingSteps.length - 1}>
            Continue
          </Button>
        </div>
      </Specimen>
    </DocSection>);

}