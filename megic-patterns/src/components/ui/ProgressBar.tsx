import React from 'react';
import { cn } from '../../utils/cn';

export function ProgressBar({ value, label, className }: {value: number;label: string;className?: string;}) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('h-2 w-full overflow-hidden rounded-full bg-line', className)}>
      
      <div className="h-full rounded-full bg-primary-600 transition-[width] duration-300 ease-out" style={{ width: `${value}%` }} />
    </div>);

}