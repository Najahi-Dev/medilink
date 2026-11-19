import React, { useId } from 'react';
import { cn } from '../../utils/cn';

interface SegmentedRadioProps<T extends string> {
  legend: string;
  options: {value: T;label: string;}[];
  value: T;
  onChange: (value: T) => void;
  required?: boolean;
}

export function SegmentedRadio<T extends string>({ legend, options, value, onChange, required }: SegmentedRadioProps<T>) {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-ink-800">
        {legend}
        {required &&
        <span className="ml-0.5 text-danger-600" aria-hidden>
            *
          </span>
        }
      </legend>
      <div className="flex min-h-[44px] gap-1 rounded-lg border border-line-strong bg-canvas p-1">
        {options.map((o) => {
          const active = value === o.value;
          return (
            <label
              key={o.value}
              className={cn(
                'flex flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-md px-2 text-sm font-medium transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary-500/40',
                active ? 'bg-white text-primary-700 shadow-sm' : 'text-ink-600 hover:text-ink-900'
              )}>
              
              <input type="radio" name={name} value={o.value} checked={active} onChange={() => onChange(o.value)} className="sr-only" />
              {o.label}
            </label>);

        })}
      </div>
    </fieldset>);

}