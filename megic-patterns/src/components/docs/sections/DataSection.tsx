import React, { useState } from 'react';
import { CalendarCheckIcon, CalendarXIcon, DollarSignIcon, UserCheckIcon } from 'lucide-react';
import { appointments } from '../../../data/appointments';
import { AppointmentsTable } from '../../appointments/AppointmentsTable';
import { StatCard } from '../../ui/StatCard';
import { Tabs } from '../../ui/Tabs';
import { DocSection } from '../DocSection';
import { Specimen } from '../Specimen';

export function DataSection() {
  const [tableState, setTableState] = useState('loaded');

  return (
    <DocSection
      id="data"
      title="Data display"
      description="KPI cards lead with the single number that matters most for the role; tables handle everything operational with search, filters and pagination.">
      
      <Specimen
        title="KPI cards"
        description="The first card is featured (filled teal, larger value). Trend colour follows meaning, so fewer cancellations shows green."
        bare>
        
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="sm:col-span-2 xl:col-span-1">
            <StatCard featured label="Today's appointments" value="184" delta={12} deltaLabel="vs last Monday" icon={CalendarCheckIcon} />
          </div>
          <StatCard label="Checked in" value="126" delta={5} deltaLabel="vs last Monday" icon={UserCheckIcon} />
          <StatCard label="Cancellations" value="7" delta={-18} deltaLabel="vs last Monday" icon={CalendarXIcon} invertTrend />
          <StatCard label="Revenue today" value="$9,420" delta={-3} deltaLabel="vs last Monday" icon={DollarSignIcon} />
        </div>
      </Specimen>

      <Specimen
        title="Data table"
        description="Search across patient, doctor and ID; filter by status and branch. Below 768px rows become stacked cards. Switch states to preview loading and empty."
        bare>
        
        <Tabs
          variant="segmented"
          ariaLabel="Table state"
          value={tableState}
          onChange={setTableState}
          className="mb-4"
          tabs={[
          { id: 'loaded', label: 'Loaded' },
          { id: 'loading', label: 'Loading' },
          { id: 'empty', label: 'Empty' }]
          } />
        
        <AppointmentsTable key={tableState} data={tableState === 'empty' ? [] : appointments} loading={tableState === 'loading'} />
      </Specimen>
    </DocSection>);

}