import React from 'react';
import { ArrowDownRightIcon, ArrowUpRightIcon } from 'lucide-react';
import type { Kpi } from '../../types/medilink';
import { cn } from '../../utils/cn';

interface StatCardProps extends Kpi {
  featured?: boolean;
}

export function StatCard({ label, value, delta, deltaLabel, icon: Icon, invertTrend = false, featured = false }: StatCardProps) {
  const up = (delta ?? 0) >= 0;
  const good = invertTrend ? !up : up;
  const TrendIcon = up ? ArrowUpRightIcon : ArrowDownRightIcon;

  return (
    <div
      className={cn(
        'flex h-full flex-col rounded-card p-5',
        featured ? 'bg-primary-700 text-white shadow-card' : 'border border-line bg-white shadow-card'
      )}>
      
      <div className="flex items-start justify-between gap-3">
        <p className={cn('text-sm font-medium', featured ? 'text-primary-100' : 'text-ink-600')}>{label}</p>
        <span
          className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg', featured ? 'bg-white/15 text-white' : 'bg-primary-50 text-primary-600')}
          aria-hidden>
          
          <Icon className="h-[18px] w-[18px]" />
        </span>
      </div>
      <p className={cn('mt-3 font-semibold tracking-tight tabular-nums', featured ? 'text-4xl' : 'text-2xl text-ink-900')}>{value}</p>
      <div className="mt-auto pt-3">
        {delta !== undefined ?
        <p className={cn('flex items-center gap-1.5 text-xs', featured ? 'text-primary-100' : 'text-ink-500')}>
            <span
            className={cn(
              'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold',
              featured ? 'bg-white/15 text-white' : good ? 'bg-success-50 text-success-700' : 'bg-danger-50 text-danger-700'
            )}>
            
              <TrendIcon className="h-3 w-3" aria-hidden />
              {Math.abs(delta)}%
            </span>
            {deltaLabel}
          </p> :

        <p className={cn('text-xs', featured ? 'text-primary-100' : 'text-ink-500')}>Live · updated 2 min ago</p>
        }
      </div>
    </div>);

}