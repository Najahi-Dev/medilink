import React, { useState } from 'react';
import { CalendarPlusIcon, MailIcon, PhoneIcon, SearchIcon, Trash2Icon } from 'lucide-react';
import { branches, doctors, services } from '../../../data/clinic';
import { isDateUnavailable } from '../../../utils/schedule';
import { Button } from '../../ui/Button';
import { DatePicker } from '../../ui/DatePicker';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';
import { DocSection } from '../DocSection';
import { Specimen } from '../Specimen';
import { SpecimenRow } from '../SpecimenRow';

export function FormsSection() {
  const [branch, setBranch] = useState('riverside');
  const [doctor, setDoctor] = useState('');
  const [service, setService] = useState('s2');
  const [date, setDate] = useState<Date | null>(new Date(2026, 10, 11));
  const [saving, setSaving] = useState(false);

  const save = () => {
    setSaving(true);
    window.setTimeout(() => setSaving(false), 1400);
  };

  return (
    <DocSection
      id="forms"
      title="Buttons & form controls"
      description="One primary button per view. Controls are 44px tall by default, with visible labels above every field and errors written as instructions.">
      
      <Specimen title="Buttons" description="Use sm (36px) only inside dense desktop toolbars and tables.">
        <div className="space-y-6">
          <SpecimenRow label="Variants">
            <Button leftIcon={<CalendarPlusIcon />}>Book appointment</Button>
            <Button variant="secondary">View details</Button>
            <Button variant="outline">Reschedule</Button>
            <Button variant="ghost">Skip for now</Button>
            <Button variant="danger" leftIcon={<Trash2Icon />}>
              Cancel appointment
            </Button>
          </SpecimenRow>
          <SpecimenRow label="Sizes">
            <Button size="sm">Small · 36</Button>
            <Button>Medium · 44</Button>
            <Button size="lg">Large · 48</Button>
          </SpecimenRow>
          <SpecimenRow label="States">
            <Button loading={saving} onClick={save}>
              {saving ? 'Saving…' : 'Save changes'}
            </Button>
            <Button disabled>Disabled</Button>
            <Button variant="outline" size="icon" aria-label="Search">
              <SearchIcon />
            </Button>
          </SpecimenRow>
        </div>
      </Specimen>

      <div className="grid gap-10 xl:grid-cols-2">
        <Specimen title="Text inputs">
          <div className="grid gap-5">
            <Input label="Full name" defaultValue="Hannah Lim" hint="As shown on your ID or insurance card." />
            <Input label="Email" type="email" placeholder="you@example.com" leftIcon={<MailIcon />} />
            <Input label="Mobile number" defaultValue="+61 412 55" leftIcon={<PhoneIcon />} error="Enter a 10-digit mobile number, e.g. +61 412 555 018." />
            <Input label="Patient ID" defaultValue="P-10342" disabled hint="Assigned by the clinic." />
          </div>
        </Specimen>

        <Specimen title="Dropdowns & date picker" description="Options can carry a second line for context like specialty or price.">
          <div className="grid gap-5">
            <Select label="Branch" options={branches} value={branch} onChange={setBranch} />
            <Select label="Service" options={services} value={service} onChange={setService} />
            <Select label="Doctor" options={doctors} value={doctor} onChange={setDoctor} placeholder="Any available doctor" />
            <DatePicker label="Appointment date" value={date} onChange={setDate} isDisabled={isDateUnavailable} hint="Sundays, past dates and fully booked days are unavailable." />
          </div>
        </Specimen>
      </div>
    </DocSection>);

}