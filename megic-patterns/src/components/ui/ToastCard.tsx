import React from 'react';
import { CircleCheckIcon, CircleXIcon, InfoIcon, TriangleAlertIcon, XIcon } from 'lucide-react';
import { cn } from '../../utils/cn';

export type ToastTone = 'success' | 'error' | 'info' | 'warning';

interface ToastCardProps {
  tone: ToastTone;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
}

const toneMeta: Record<ToastTone, {icon: typeof InfoIcon;className: string;}> = {
  success: { icon: CircleCheckIcon, className: 'bg-success-50 text-success-600' },
  error: { icon: CircleXIcon, className: 'bg-danger-50 text-danger-600' },
  info: { icon: InfoIcon, className: 'bg-primary-50 text-primary-600' },
  warning: { icon: TriangleAlertIcon, className: 'bg-warning-50 text-warning-600' }
};

export function ToastCard({ tone, title, description, actionLabel, onAction, onDismiss }: ToastCardProps) {
  const { icon: Icon, className } = toneMeta[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className="flex w-full items-start gap-3 rounded-card border border-line bg-white p-4 shadow-pop sm:w-[360px]">
      
      <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg', className)} aria-hidden>
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-sm font-semibold text-ink-900">{title}</p>
        {description && <p className="mt-0.5 text-sm text-ink-600">{description}</p>}
        {actionLabel &&
        <button
          type="button"
          onClick={onAction}
          className="mt-2 text-sm font-semibold text-primary-700 underline-offset-2 hover:underline">
          
            {actionLabel}
          </button>
        }
      </div>
      {onDismiss &&
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={onDismiss}
        className="-mr-1 -mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink-400 transition-colors duration-150 hover:bg-canvas hover:text-ink-700">
        
          <XIcon className="h-4 w-4" />
        </button>
      }
    </div>);

}