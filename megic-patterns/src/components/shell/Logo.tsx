import React from 'react';
import { PlusIcon } from 'lucide-react';
import { cn } from '../../utils/cn';

export function Logo({ tone = 'dark' }: {tone?: 'dark' | 'light';}) {
  const light = tone === 'light';
  return (
    <span className="flex items-center gap-2.5">
      <span className={cn('grid h-9 w-9 place-items-center rounded-lg', light ? 'bg-white text-primary-700' : 'bg-primary-600 text-white')} aria-hidden>
        <PlusIcon className="h-5 w-5" strokeWidth={3} />
      </span>
      <span className={cn('text-lg font-bold tracking-tight', light ? 'text-white' : 'text-ink-900')}>
        Medi<span className={light ? 'text-primary-200' : 'text-primary-600'}>Link</span>
      </span>
    </span>);

}