import React from 'react';
import { docsSectionIds, docsSections } from '../../data/docsSections';
import { useActiveSection } from '../../hooks/useActiveSection';
import { cn } from '../../utils/cn';

export function DocsNav({ variant }: {variant: 'sidebar' | 'chips';}) {
  const active = useActiveSection(docsSectionIds);

  if (variant === 'chips') {
    return (
      <nav aria-label="Design system sections" className="scrollbar-none -mx-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
        <ul className="flex gap-2">
          {docsSections.map((s) =>
          <li key={s.id}>
              <a
              href={`#${s.id}`}
              aria-current={active === s.id ? 'true' : undefined}
              className={cn(
                'flex h-10 items-center whitespace-nowrap rounded-full border px-4 text-sm font-medium transition-colors duration-150',
                active === s.id ? 'border-primary-600 bg-primary-600 text-white' : 'border-line bg-white text-ink-700 hover:border-ink-300'
              )}>
              
                {s.label}
              </a>
            </li>
          )}
        </ul>
      </nav>);

  }

  return (
    <nav aria-label="Design system sections">
      <p className="mb-3 px-3 text-xs font-semibold text-ink-500">On this page</p>
      <ul className="space-y-0.5">
        {docsSections.map((s) =>
        <li key={s.id}>
            <a
            href={`#${s.id}`}
            aria-current={active === s.id ? 'true' : undefined}
            className={cn(
              'flex h-10 items-center rounded-lg px-3 text-sm font-medium transition-colors duration-150',
              active === s.id ? 'bg-primary-50 text-primary-700' : 'text-ink-600 hover:bg-white hover:text-ink-900'
            )}>
            
              {s.label}
            </a>
          </li>
        )}
      </ul>
    </nav>);

}