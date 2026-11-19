import React, { useId } from 'react';
import { CheckIcon } from 'lucide-react';
import { cn } from '../../utils/cn';

interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: React.ReactNode;
  error?: string;
}

export function Checkbox({ checked, onChange, label, error }: CheckboxProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-3 py-1">
        <span className="relative mt-0.5 grid h-5 w-5 shrink-0 place-items-center">
          <input
            id={id}
            type="checkbox"
            checked={checked}
            onChange={(e) => onChange(e.target.checked)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            className={cn(
              'peer h-5 w-5 cursor-pointer appearance-none rounded-md border bg-white transition-colors duration-150 checked:border-primary-600 checked:bg-primary-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/25',
              error ? 'border-danger-600' : 'border-line-strong'
            )} />
          
          <CheckIcon className="pointer-events-none absolute hidden h-3.5 w-3.5 text-white peer-checked:block" strokeWidth={3} aria-hidden />
        </span>
        <span className="text-sm text-ink-700">{label}</span>
      </label>
      {error &&
      <p id={`${id}-error`} className="ml-8 mt-1 text-xs font-medium text-danger-700">
          {error}
        </p>
      }
    </div>);

}