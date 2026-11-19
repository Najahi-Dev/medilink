import React from 'react';
import { AppointmentsLineChart } from '../../charts/AppointmentsLineChart';
import { SpecialtyBarChart } from '../../charts/SpecialtyBarChart';
import { StatusDonutChart } from '../../charts/StatusDonutChart';
import { DocSection } from '../DocSection';

export function ChartsSection() {
  return (
    <DocSection
      id="charts"
      title="Charts"
      description="Line for trends over time, horizontal bar for comparing categories, donut for part-to-whole. Teal for volume; status colours only when the data is appointment status.">
      
      <div className="grid gap-6 lg:grid-cols-3">
        <AppointmentsLineChart className="lg:col-span-2" />
        <StatusDonutChart className="lg:row-span-2" />
        <SpecialtyBarChart className="lg:col-span-2" />
      </div>
    </DocSection>);

}