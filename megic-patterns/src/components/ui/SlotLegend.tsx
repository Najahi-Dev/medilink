import React from 'react';
import type { SlotState } from '../../types/medilink';
import { cn } from '../../utils/cn';
import { slotStateStyles } from './TimeSlotGrid';

const items: {state: SlotState;label: string;}[] = [
{ state: 'available', label: 'Available' },
{ state: 'selected', label: 'Selected' },
{ state: 'booked', label: 'Booked' },
{ state: 'unavailable', label: 'Unavailable' }];


export function SlotLegend() {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-2" aria-label="Time slot legend">
      {items.map((item) =>
      <li key={item.state} className="flex items-center gap-2 text-xs font-medium text-ink-600">
          <span className={cn('h-4 w-6 rounded border', slotStateStyles[item.state], 'no-underline')} aria-hidden />
          {item.label}
        </li>
      )}
    </ul>);

}