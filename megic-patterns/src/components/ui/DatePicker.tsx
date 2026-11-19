import React, { useCallback, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { format } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import { useClickOutside } from '../../hooks/useClickOutside';
import { cn } from '../../utils/cn';
import { popoverMotion } from '../../utils/motion';
import { Calendar } from './Calendar';

interface DatePickerProps {
  label: string;
  value: Date | null;
  onChange: (date: Date) => void;
  isDisabled?: (date: Date) => boolean;
  hint?: string;
  placeholder?: string;
}

export function DatePicker({ label, value, onChange, isDisabled, hint, placeholder = 'Select a date' }: DatePickerProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(rootRef, close, open);

  return (
    <div ref={rootRef} className="relative flex flex-col gap-1.5">
      <span id={`${id}-label`} className="text-sm font-medium text-ink-800">
        {label}
      </span>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-labelledby={`${id}-label ${id}-value`}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'flex h-11 w-full items-center gap-2.5 rounded-lg border bg-white px-3.5 text-left text-sm transition-[border-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/15',
          open ? 'border-primary-500 ring-4 ring-primary-500/15' : 'border-line-strong hover:border-ink-300'
        )}>
        
        <CalendarIcon className="h-4 w-4 shrink-0 text-ink-400" aria-hidden />
        <span id={`${id}-value`} className={cn('flex-1 truncate', value ? 'text-ink-900' : 'text-ink-400')}>
          {value ? format(value, 'EEE, d MMM yyyy') : placeholder}
        </span>
      </button>
      {hint && <p className="text-xs text-ink-500">{hint}</p>}
      <AnimatePresence>
        {open &&
        <motion.div
          {...popoverMotion}
          role="dialog"
          aria-label={`Choose ${label.toLowerCase()}`}
          className="absolute left-0 top-[72px] z-30 origin-top-left rounded-card border border-line bg-white p-4 shadow-pop">
          
            <Calendar
            selected={value}
            isDisabled={isDisabled}
            onSelect={(d) => {
              onChange(d);
              setOpen(false);
            }} />
          
          </motion.div>
        }
      </AnimatePresence>
    </div>);

}