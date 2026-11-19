import React, { useId, useRef } from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../utils/cn';
import { EASE_OUT } from '../../utils/motion';

export interface TabItem {
  id: string;
  label: string;
  count?: number;
}

interface TabsProps {
  tabs: TabItem[];
  value: string;
  onChange: (id: string) => void;
  ariaLabel: string;
  variant?: 'underline' | 'segmented';
  className?: string;
}

export function Tabs({ tabs, value, onChange, ariaLabel, variant = 'underline', className }: TabsProps) {
  const layoutId = useId();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const next = (index + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    refs.current[next]?.focus();
    onChange(tabs[next].id);
  };

  const segmented = variant === 'segmented';

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'scrollbar-none overflow-x-auto',
        segmented ? 'inline-flex max-w-full gap-1 rounded-card border border-line bg-canvas p-1' : 'flex gap-6 border-b border-line',
        className
      )}>
      
      {tabs.map((tab, i) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, i)}
            className={cn(
              'relative flex shrink-0 items-center gap-2 whitespace-nowrap text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/25',
              segmented ? 'h-9 rounded-lg px-3.5' : 'h-11 rounded-t-md',
              active ? segmented ? 'text-ink-900' : 'text-primary-700' : 'text-ink-500 hover:text-ink-900'
            )}>
            
            {active &&
            <motion.span
              layoutId={layoutId}
              transition={{ duration: 0.22, ease: EASE_OUT }}
              className={cn(
                'absolute',
                segmented ? 'inset-0 rounded-lg border border-line bg-white shadow-sm' : 'inset-x-0 -bottom-px h-0.5 rounded-full bg-primary-600'
              )}
              aria-hidden />

            }
            <span className="relative">{tab.label}</span>
            {tab.count !== undefined &&
            <span
              className={cn(
                'relative rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums',
                active ? 'bg-primary-50 text-primary-700' : 'bg-canvas text-ink-600'
              )}>
              
                {tab.count}
              </span>
            }
          </button>);

      })}
    </div>);

}