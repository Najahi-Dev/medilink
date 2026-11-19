import React from 'react';

export function ChartLegend({ items }: {items: {label: string;color: string;}[];}) {
  return (
    <ul className="flex flex-wrap items-center gap-4">
      {items.map((item) =>
      <li key={item.label} className="flex items-center gap-2 text-xs font-medium text-ink-600">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} aria-hidden />
          {item.label}
        </li>
      )}
    </ul>);

}