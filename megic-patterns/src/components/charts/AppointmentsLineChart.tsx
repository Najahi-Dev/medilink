import React from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { chartColors, weeklyAppointments } from '../../data/charts';
import { ChartCard } from './ChartCard';
import { ChartLegend } from './ChartLegend';
import { ChartTooltip } from './ChartTooltip';

export function AppointmentsLineChart({ className }: {className?: string;}) {
  return (
    <ChartCard
      className={className}
      title="Appointments, last 7 days"
      subtitle="All branches · closed Sundays"
      action={
      <ChartLegend
        items={[
        { label: 'Booked', color: chartColors.primary },
        { label: 'Completed', color: chartColors.secondary }]
        } />

      }>
      
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={weeklyAppointments} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={chartColors.grid} strokeDasharray="4 4" />
            <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: chartColors.axis, fontSize: 12 }} dy={8} />
            <YAxis tickLine={false} axisLine={false} tick={{ fill: chartColors.axis, fontSize: 12 }} width={44} />
            <Tooltip content={<ChartTooltip />} cursor={{ stroke: chartColors.grid, strokeWidth: 1 }} />
            <Line type="monotone" dataKey="booked" name="Booked" stroke={chartColors.primary} strokeWidth={2.5} dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }} />
            <Line type="monotone" dataKey="completed" name="Completed" stroke={chartColors.secondary} strokeWidth={2.5} dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>);

}