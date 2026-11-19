import React from 'react';
import { motion } from 'framer-motion';
import { roleMenus } from '../../data/navigation';
import { cn } from '../../utils/cn';
import { EASE_OUT } from '../../utils/motion';

interface BottomTabBarProps {
  active: string;
  onChange: (label: string) => void;
  badges?: Record<string, number>;
}

export function BottomTabBar({ active, onChange, badges }: BottomTabBarProps) {
  return (
    <nav aria-label="Primary" className="shrink-0 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
      <ul className="grid grid-cols-5">
        {roleMenus.patient.map((item) => {
          const isActive = item.label === active;
          const Icon = item.icon;
          const badge = badges ? badges[item.label] : item.badge;
          return (
            <li key={item.label}>
              <button
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onChange(item.label)}
                className={cn(
                  'relative flex min-h-[60px] w-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors duration-150',
                  isActive ? 'text-primary-700' : 'text-ink-500 hover:text-ink-800'
                )}>
                
                {isActive &&
                <motion.span
                  layoutId="bottom-tab-indicator"
                  transition={{ duration: 0.22, ease: EASE_OUT }}
                  className="absolute top-0 h-0.5 w-8 rounded-full bg-primary-600"
                  aria-hidden />

                }
                <span className="relative">
                  <Icon className="h-[22px] w-[22px]" strokeWidth={isActive ? 2.25 : 1.75} aria-hidden />
                  {badge !== undefined && badge > 0 &&
                  <span className="absolute -right-2 -top-1 grid h-4 min-w-[16px] place-items-center rounded-full bg-danger-600 px-1 text-[10px] font-semibold text-white ring-2 ring-white">
                      {badge}
                      <span className="sr-only"> unread</span>
                    </span>
                  }
                </span>
                {item.label}
              </button>
            </li>);

        })}
      </ul>
    </nav>);

}