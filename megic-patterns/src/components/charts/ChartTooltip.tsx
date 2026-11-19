import React from 'react';

interface TooltipEntry {
  name?: string;
  value?: number | string;
  color?: string;
  payload?: {fill?: string;};
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
  valuePrefix?: string;
}

export function ChartTooltip({ active, payload, label, valuePrefix = '' }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-[140px] rounded-lg border border-line bg-white px-3 py-2 shadow-pop">
      {label !== undefined && label !== '' && <p className="mb-1 text-xs font-semibold text-ink-900">{label}</p>}
      {payload.map((p) =>
      <div key={p.name} className="flex items-center gap-2 py-0.5 text-xs text-ink-600">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: p.color ?? p.payload?.fill }} aria-hidden />
          {p.name}
          <span className="ml-auto pl-3 font-semibold tabular-nums text-ink-900">
            {valuePrefix}
            {typeof p.value === 'number' ? p.value.toLocaleString() : p.value}
          </span>
        </div>
      )}
    </div>);

}