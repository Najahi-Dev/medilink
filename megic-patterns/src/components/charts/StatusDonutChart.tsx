import React from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { statusBreakdown } from '../../data/charts';
import { statusMeta } from '../../data/status';
import { ChartCard } from './ChartCard';
import { ChartTooltip } from './ChartTooltip';

export function StatusDonutChart({ className }: {className?: string;}) {
  const total = statusBreakdown.reduce((sum, d) => sum + d.value, 0);
  const data = statusBreakdown.map((d) => ({ ...d, name: statusMeta[d.status].label }));

  return (
    <ChartCard className={className} title="Status breakdown" subtitle="November to date">
      <div className="relative mx-auto h-48 w-48">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={62} outerRadius={90} paddingAngle={2} stroke="none" startAngle={90} endAngle={-270}>
              {data.map((d) =>
              <Cell key={d.status} fill={statusMeta[d.status].hex} />
              )}
            </Pie>
            <Tooltip content={<ChartTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-2xl font-semibold tabular-nums text-ink-900">{total.toLocaleString()}</p>
            <p className="text-xs text-ink-500">appointments</p>
          </div>
        </div>
      </div>
      <ul className="mt-5 space-y-2.5">
        {data.map((d) =>
        <li key={d.status} className="flex items-center gap-2.5 text-sm">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: statusMeta[d.status].hex }} aria-hidden />
            <span className="flex-1 text-ink-700">{d.name}</span>
            <span className="font-semibold tabular-nums text-ink-900">{d.value}</span>
            <span className="w-11 text-right tabular-nums text-ink-500">{Math.round(d.value / total * 100)}%</span>
          </li>
        )}
      </ul>
    </ChartCard>);

}