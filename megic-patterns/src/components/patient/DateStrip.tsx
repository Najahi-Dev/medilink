import React from 'react';
import { addDays, format, isSameDay } from 'date-fns';
import { TODAY } from '../../data/clinic';
import { cn } from '../../utils/cn';
import { isDateUnavailable } from '../../utils/schedule';

interface DateStripProps {
  selected: Date;
  onSelect: (date: Date) => void;
  days?: number;
}

export function DateStrip({ selected, onSelect, days = 14 }: DateStripProps) {
  const dates = Array.from({ length: days }, (_, i) => addDays(TODAY, i));
  return (
    <div className="scrollbar-none -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="group" aria-label="Choose a date">
      <div className="flex gap-2 pb-1">
        {dates.map((d) => {
          const disabled = isDateUnavailable(d);
          const active = isSameDay(d, selected);
          const today = isSameDay(d, TODAY);
          return (
            <button
              key={d.toISOString()}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              aria-label={`${format(d, 'EEEE d MMMM')}${disabled ? ', unavailable' : ''}`}
              onClick={() => onSelect(d)}
              className={cn(
                'flex h-[72px] w-[60px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg border text-sm transition-[background-color,border-color,color] duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/25',
                active ?
                'border-primary-600 bg-primary-600 text-white' :
                disabled ?
                'cursor-not-allowed border-transparent bg-canvas text-ink-300' :
                'border-line-strong bg-white text-ink-800 hover:border-primary-500 hover:bg-primary-50'
              )}>
              
              <span className={cn('text-xs font-medium', active ? 'text-primary-100' : disabled ? '' : 'text-ink-500')}>{today ? 'Today' : format(d, 'EEE')}</span>
              <span className="text-lg font-semibold tabular-nums leading-none">{format(d, 'd')}</span>
              <span className={cn('text-[11px]', active ? 'text-primary-100' : disabled ? '' : 'text-ink-500')}>{format(d, 'MMM')}</span>
            </button>);

        })}
      </div>
    </div>);

}