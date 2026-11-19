import React from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { chartColors, specialtyVolume } from '../../data/charts';
import { ChartCard } from './ChartCard';
import { ChartTooltip } from './ChartTooltip';

export function SpecialtyBarChart({ className }: {className?: string;}) {
  return (
    <ChartCard className={className} title="Appointments by specialty" subtitle="November to date · top specialty highlighted">
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={specialtyVolume} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }} barSize={20}>
            <CartesianGrid horizontal={false} stroke={chartColors.grid} strokeDasharray="4 4" />
            <XAxis type="number" tickLine={false} axisLine={false} tick={{ fill: chartColors.axis, fontSize: 12 }} />
            <YAxis type="category" dataKey="specialty" tickLine={false} axisLine={false} tick={{ fill: chartColors.axis, fontSize: 12 }} width={116} />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: '#F4F7FA' }} />
            <Bar dataKey="value" name="Appointments" radius={[0, 6, 6, 0]}>
              {specialtyVolume.map((d, i) =>
              <Cell key={d.specialty} fill={i === 0 ? chartColors.barStrong : chartColors.bar} />
              )}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>);

}