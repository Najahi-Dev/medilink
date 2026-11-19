import React, { useState } from 'react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths } from
'date-fns';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { TODAY } from '../../data/clinic';
import { cn } from '../../utils/cn';

interface CalendarProps {
  selected: Date | null;
  onSelect: (date: Date) => void;
  isDisabled?: (date: Date) => boolean;
  /** Optional per-day marker: 'busy' shows a dot, 'blocked' tints the day. */
  getDayMarker?: (date: Date) => 'busy' | 'blocked' | undefined;
  className?: string;
}

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

export function Calendar({ selected, onSelect, isDisabled, getDayMarker, className }: CalendarProps) {
  const [month, setMonth] = useState(startOfMonth(selected ?? TODAY));
  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 })
  });

  return (
    <div className={cn('w-full max-w-[320px]', className)}>
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-semibold text-ink-900" aria-live="polite">
          {format(month, 'MMMM yyyy')}
        </p>
        <div className="flex gap-1">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setMonth(subMonths(month, 1))}
            className="grid h-9 w-9 place-items-center rounded-lg text-ink-600 transition-colors duration-150 hover:bg-canvas">
            
            <ChevronLeftIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => setMonth(addMonths(month, 1))}
            className="grid h-9 w-9 place-items-center rounded-lg text-ink-600 transition-colors duration-150 hover:bg-canvas">
            
            <ChevronRightIcon className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="mb-1 grid grid-cols-7 text-center text-xs font-medium text-ink-500" aria-hidden>
        {WEEKDAYS.map((d) =>
        <span key={d} className="py-1.5">
            {d}
          </span>
        )}
      </div>
      <div className="grid grid-cols-7 gap-y-1">
        {days.map((day) => {
          const outside = !isSameMonth(day, month);
          const disabled = outside || (isDisabled?.(day) ?? false);
          const isSelected = !!selected && isSameDay(day, selected);
          const isToday = isSameDay(day, TODAY);
          const marker = outside ? undefined : getDayMarker?.(day);
          return (
            <div key={day.toISOString()} className="flex justify-center">
              <button
                type="button"
                disabled={disabled}
                onClick={() => onSelect(day)}
                aria-pressed={isSelected}
                aria-label={`${format(day, 'EEEE, d MMMM yyyy')}${isToday ? ', today' : ''}${marker === 'blocked' ? ', blocked' : marker === 'busy' ? ', has appointments' : ''}${disabled && !outside ? ', unavailable' : ''}`}
                className={cn(
                  'relative grid h-10 w-10 place-items-center rounded-lg text-sm tabular-nums transition-colors duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/25',
                  outside && 'invisible',
                  isSelected ?
                  'bg-primary-600 font-semibold text-white' :
                  disabled ?
                  'cursor-not-allowed text-ink-300' :
                  marker === 'blocked' ?
                  'bg-cancelled-bg font-medium text-cancelled-fg hover:bg-cancelled-bg' :
                  'text-ink-800 hover:bg-primary-50 hover:text-primary-700',
                  isToday && !isSelected && 'font-semibold text-primary-700 ring-1 ring-inset ring-primary-300'
                )}>
                
                {format(day, 'd')}
                {marker === 'busy' &&
                <span className={cn('absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full', isSelected ? 'bg-white' : 'bg-primary-500')} aria-hidden />
                }
              </button>
            </div>);

        })}
      </div>
    </div>);

}