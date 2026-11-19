import React from 'react';
import { branchSearchOptions } from '../../data/branchDetails';
import { specializationOptions } from '../../data/services';
import type { Availability } from '../../hooks/useDoctorSearch';
import { isDateUnavailable } from '../../utils/schedule';
import { DatePicker } from '../ui/DatePicker';
import { Select } from '../ui/Select';

const availabilityOptions = [
{ value: '', label: 'Any time' },
{ value: 'today', label: 'Available today' },
{ value: 'next3', label: 'Within 3 days' },
{ value: 'week', label: 'This week' }];


const consultOptions = [
{ value: '', label: 'Any type' },
{ value: 'in-person', label: 'In-person' },
{ value: 'online', label: 'Online' }];


interface SearchFiltersProps {
  specialization: string;
  setSpecialization: (v: string) => void;
  branchId: string;
  setBranchId: (v: string) => void;
  date: Date | null;
  setDate: (d: Date | null) => void;
  availability: Availability;
  setAvailability: (v: Availability) => void;
  consult: string;
  setConsult: (v: string) => void;
  showDoctorFilters: boolean;
  layout: 'row' | 'stack';
}

export function SearchFilters(p: SearchFiltersProps) {
  return (
    <div className={p.layout === 'row' ? 'grid gap-3 md:grid-cols-3 xl:grid-cols-5' : 'grid gap-5'}>
      <Select label="Specialization" options={specializationOptions} value={p.specialization} onChange={p.setSpecialization} />
      {p.showDoctorFilters &&
      <>
          <Select label="Clinic" options={branchSearchOptions} value={p.branchId} onChange={p.setBranchId} />
          <DatePicker label="Available by" value={p.date} onChange={p.setDate} isDisabled={isDateUnavailable} placeholder="Any date" />
          <Select label="Availability" options={availabilityOptions} value={p.availability} onChange={(v) => p.setAvailability(v as Availability)} />
          <Select label="Consultation type" options={consultOptions} value={p.consult} onChange={p.setConsult} />
        </>
      }
    </div>);

}