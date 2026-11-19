import React from 'react';
import { SearchIcon } from 'lucide-react';
import { statusFilterOptions } from '../../../data/status';
import type { DoctorAppointmentsState } from '../../../hooks/useDoctorAppointments';
import { DatePicker } from '../../ui/DatePicker';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';

const typeOptions = [
{ value: 'all', label: 'All types' },
{ value: 'in-person', label: 'In-person' },
{ value: 'online', label: 'Online' }];


export function AppointmentFilters({ s }: {s: DoctorAppointmentsState;}) {
  const showRange = s.view === 'list';
  return (
    <div className="rounded-card border border-line bg-white p-4 shadow-card">
      <div className={showRange ? 'grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1.4fr)_1fr_1fr_1fr_1fr]' : 'grid gap-3 md:grid-cols-[minmax(0,1.4fr)_1fr_1fr]'}>
        <Input label="Patient" placeholder="Name, Patient ID or reference" leftIcon={<SearchIcon />} value={s.query} onChange={(e) => s.setQuery(e.target.value)} />
        {showRange &&
        <>
            <DatePicker label="From" value={s.from} onChange={s.setFrom} placeholder="Any date" />
            <DatePicker label="To" value={s.to} onChange={s.setTo} placeholder="Any date" />
          </>
        }
        <Select label="Status" options={statusFilterOptions} value={s.status} onChange={s.setStatus} />
        <Select label="Type" options={typeOptions} value={s.type} onChange={s.setType} />
      </div>
      {s.activeFilters > 0 &&
      <div className="mt-3 flex items-center gap-3 text-sm">
          <span className="text-ink-600">
            {s.view === 'list' ? `${s.listRows.length} appointment${s.listRows.length === 1 ? '' : 's'}` : 'Filters applied to calendar'}
          </span>
          <button type="button" onClick={s.reset} className="font-semibold text-primary-700 hover:underline">
            Reset filters
          </button>
        </div>
      }
    </div>);

}