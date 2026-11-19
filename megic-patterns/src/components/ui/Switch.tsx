import React, { useId } from 'react';
import { cn } from '../../utils/cn';

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  hideLabel?: boolean;
  disabled?: boolean;
}

export function Switch({ checked, onChange, label, description, hideLabel = false, disabled = false }: SwitchProps) {
  const id = useId();
  return (
    <div className={cn('flex items-start gap-3', disabled && 'opacity-50')}>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={hideLabel ? label : undefined}
        aria-describedby={description && !hideLabel ? `${id}-desc` : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/25',
          checked ? 'bg-primary-600' : 'bg-line-strong'
        )}>
        
        <span
          className={cn('inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-150 ease-out', checked ? 'translate-x-[22px]' : 'translate-x-0.5')}
          aria-hidden />
        
      </button>
      {!hideLabel &&
      <label htmlFor={id} className="cursor-pointer">
          <span className="block text-sm font-medium text-ink-900">{label}</span>
          {description &&
        <span id={`${id}-desc`} className="block text-xs text-ink-500">
              {description}
            </span>
        }
        </label>
      }
    </div>);

}