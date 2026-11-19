import React, { useMemo } from 'react';
import { format } from 'date-fns';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { TODAY } from '../../../data/clinic';
import { chartColors } from '../../../data/charts';
import { statusMeta } from '../../../data/status';
import type { DoctorAppointment } from '../../../types/doctor';
import { weekDays } from '../../../utils/doctorSchedule';
import { ChartCard } from '../../charts/ChartCard';
import { ChartLegend } from '../../charts/ChartLegend';
import { ChartTooltip } from '../../charts/ChartTooltip';

const series = [
{ key: 'completed', label: 'Completed' },
{ key: 'confirmed', label: 'Confirmed' },
{ key: 'pending', label: 'Pending' }] as
const;

export function WeeklyAppointmentsChart({ appointments }: {appointments: DoctorAppointment[];}) {
  const data = useMemo(
    () =>
    weekDays(TODAY).map((d) => {
      const key = format(d, 'yyyy-MM-dd');
      const day = appointments.filter((a) => a.date === key);
      return {
        day: format(d, 'EEE d'),
        completed: day.filter((a) => a.status === 'completed').length,
        confirmed: day.filter((a) => a.status === 'confirmed').length,
        pending: day.filter((a) => a.status === 'pending').length
      };
    }),
    [appointments]
  );
  const total = data.reduce((s, d) => s + d.completed + d.confirmed + d.pending, 0);

  return (
    <ChartCard
      title="This week"
      subtitle={`${total} appointments · 9–15 Nov, cancellations excluded`}
      action={<ChartLegend items={series.map((s) => ({ label: s.label, color: statusMeta[s.key].hex }))} />}>
      
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 4, left: -24, bottom: 0 }} barSize={28}>
            <CartesianGrid vertical={false} stroke={chartColors.grid} strokeDasharray="4 4" />
            <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: chartColors.axis, fontSize: 12 }} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: chartColors.axis, fontSize: 12 }} />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: '#F4F7FA' }} />
            {series.map((s, i) =>
            <Bar key={s.key} dataKey={s.key} name={s.label} stackId="a" fill={statusMeta[s.key].hex} radius={i === series.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]} />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>);

}