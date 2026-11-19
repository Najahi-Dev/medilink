import React, { useCallback, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckIcon, ChevronDownIcon } from 'lucide-react';
import { useClickOutside } from '../../hooks/useClickOutside';
import { cn } from '../../utils/cn';
import { popoverMotion } from '../../utils/motion';

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
}

interface SelectProps {
  label: string;
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  leftIcon?: React.ReactNode;
  hideLabel?: boolean;
  className?: string;
}

export function Select({ label, options, value, onChange, placeholder = 'Select…', leftIcon, hideLabel = false, className }: SelectProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = options.find((o) => o.value === value);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(rootRef, close, open);

  const openList = () => {
    setActiveIndex(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };

  const choose = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (['ArrowDown', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(options.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      choose(options[activeIndex].value);
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className={cn('relative flex flex-col gap-1.5', className)}>
      <span id={`${id}-label`} className={cn('text-sm font-medium text-ink-800', hideLabel && 'sr-only')}>
        {label}
      </span>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-labelledby={`${id}-label ${id}-value`}
        onClick={() => open ? setOpen(false) : openList()}
        onKeyDown={handleKeyDown}
        className={cn(
          'flex h-11 w-full items-center gap-2 rounded-lg border bg-white px-3.5 text-left text-sm transition-[border-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/15',
          open ? 'border-primary-500 ring-4 ring-primary-500/15' : 'border-line-strong hover:border-ink-300'
        )}>
        
        {leftIcon && <span className="text-ink-400 [&_svg]:h-4 [&_svg]:w-4">{leftIcon}</span>}
        <span id={`${id}-value`} className={cn('flex-1 truncate', selected ? 'text-ink-900' : 'text-ink-400')}>
          {selected?.label ?? placeholder}
        </span>
        <ChevronDownIcon className={cn('h-4 w-4 shrink-0 text-ink-500 transition-transform duration-150', open && 'rotate-180')} aria-hidden />
      </button>
      <AnimatePresence>
        {open &&
        <motion.ul
          {...popoverMotion}
          id={`${id}-list`}
          role="listbox"
          aria-labelledby={`${id}-label`}
          className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-72 min-w-[220px] origin-top overflow-auto rounded-card border border-line bg-white p-1.5 shadow-pop">
          
            {options.map((o, i) => {
            const isSelected = o.value === value;
            return (
              <li
                key={o.value}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setActiveIndex(i)}
                onClick={() => choose(o.value)}
                className={cn(
                  'flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm',
                  i === activeIndex && 'bg-canvas',
                  isSelected ? 'font-semibold text-primary-700' : 'text-ink-800'
                )}>
                
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{o.label}</span>
                    {o.description && <span className="block truncate text-xs font-normal text-ink-500">{o.description}</span>}
                  </span>
                  {isSelected && <CheckIcon className="h-4 w-4 shrink-0" aria-hidden />}
                </li>);

          })}
          </motion.ul>
        }
      </AnimatePresence>
    </div>);

}