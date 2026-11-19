import React, { useState } from 'react';
import { format } from 'date-fns';
import { CalendarPlusIcon, MapPinIcon, StethoscopeIcon } from 'lucide-react';
import { branchSearchOptions } from '../../data/branchDetails';
import { specializationOptions } from '../../data/services';
import { useBookingGate } from '../../hooks/useBookingGate';
import type { ConsultType } from '../../types/medilink';
import { isDateUnavailable } from '../../utils/schedule';
import { ConsultTypeToggle } from '../booking/ConsultTypeToggle';
import { Button } from '../ui/Button';
import { DatePicker } from '../ui/DatePicker';
import { Select } from '../ui/Select';

export function HeroSearch() {
  const [specialization, setSpecialization] = useState('');
  const [branchId, setBranchId] = useState('');
  const [date, setDate] = useState<Date | null>(null);
  const [consult, setConsult] = useState<ConsultType>('in-person');
  const startBooking = useBookingGate();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startBooking({
      specialization: specialization || undefined,
      branchId: branchId || undefined,
      date: date ? format(date, 'yyyy-MM-dd') : undefined,
      consultType: consult
    });
  };

  return (
    <form
      onSubmit={submit}
      aria-label="Find an appointment"
      className="grid gap-4 rounded-card border border-line bg-white p-4 shadow-pop sm:p-5 md:grid-cols-2 xl:grid-cols-[1.15fr_1.15fr_1fr_auto_auto] xl:items-end">
      
      <Select label="Specialization" options={specializationOptions} value={specialization} onChange={setSpecialization} leftIcon={<StethoscopeIcon />} />
      <Select label="Clinic / branch" options={branchSearchOptions} value={branchId} onChange={setBranchId} leftIcon={<MapPinIcon />} />
      <DatePicker label="Date" value={date} onChange={setDate} isDisabled={isDateUnavailable} placeholder="Any date" />
      <ConsultTypeToggle value={consult} onChange={setConsult} />
      <Button type="submit" size="lg" className="h-11 md:col-span-2 xl:col-span-1" leftIcon={<CalendarPlusIcon />}>
        Book Appointment
      </Button>
    </form>);

}