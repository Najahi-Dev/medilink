import React from 'react';
import { CheckIcon, SunIcon, SunsetIcon } from 'lucide-react';
import type { SlotGroup, SlotState } from '../../types/medilink';
import { cn } from '../../utils/cn';

interface TimeSlotGridProps {
  groups: SlotGroup[];
  selected: string | null;
  onSelect: (time: string) => void;
}

export const slotStateStyles: Record<SlotState, string> = {
  available: 'border-line-strong bg-white text-ink-800 hover:border-primary-500 hover:bg-primary-50 hover:text-primary-700',
  selected: 'border-primary-600 bg-primary-600 text-white shadow-sm',
  booked: 'cursor-not-allowed border-transparent bg-noshow-bg text-ink-500 line-through decoration-ink-400',
  unavailable: 'cursor-not-allowed border-dashed border-line-strong bg-transparent text-ink-400'
};

const stateLabel: Record<SlotState, string> = {
  available: 'available',
  selected: 'selected',
  booked: 'already booked',
  unavailable: 'unavailable'
};

export function TimeSlotGrid({ groups, selected, onSelect }: TimeSlotGridProps) {
  return (
    <div className="space-y-6">
      {groups.map((group, gi) => {
        const open = group.slots.filter((s) => s.state === 'available').length;
        const Icon = gi === 0 ? SunIcon : SunsetIcon;
        return (
          <fieldset key={group.label}>
            <legend className="mb-3 flex w-full items-center gap-2 text-sm font-semibold text-ink-900">
              <Icon className="h-4 w-4 text-ink-500" aria-hidden />
              {group.label}
              <span className="font-normal text-ink-500">· {open} open</span>
            </legend>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {group.slots.map((slot) => {
                const state: SlotState = slot.state === 'available' && slot.time === selected ? 'selected' : slot.state;
                const disabled = state === 'booked' || state === 'unavailable';
                return (
                  <button
                    key={slot.time}
                    type="button"
                    disabled={disabled}
                    aria-pressed={state === 'selected'}
                    aria-label={`${slot.time}, ${stateLabel[state]}`}
                    onClick={() => onSelect(slot.time)}
                    className={cn(
                      'relative flex h-11 items-center justify-center gap-1.5 rounded-lg border text-sm font-medium tabular-nums transition-[background-color,border-color,color,transform] duration-150 ease-out focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/25 enabled:active:scale-[0.97]',
                      slotStateStyles[state]
                    )}>
                    
                    {state === 'selected' && <CheckIcon className="h-3.5 w-3.5" aria-hidden />}
                    {slot.time}
                  </button>);

              })}
            </div>
          </fieldset>);

      })}
    </div>);

}