import React from 'react';
import { BuildingIcon, VideoIcon } from 'lucide-react';
import type { ConsultType } from '../../types/medilink';
import { cn } from '../../utils/cn';

const options: {value: ConsultType;label: string;icon: typeof VideoIcon;}[] = [
{ value: 'in-person', label: 'In-person', icon: BuildingIcon },
{ value: 'online', label: 'Online', icon: VideoIcon }];


interface ConsultTypeToggleProps {
  value: ConsultType;
  onChange: (value: ConsultType) => void;
  available?: ConsultType[];
}

export function ConsultTypeToggle({ value, onChange, available }: ConsultTypeToggleProps) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium text-ink-800">Consultation type</legend>
      <div className="flex h-11 gap-1 rounded-lg border border-line-strong bg-canvas p-1">
        {options.map((o) => {
          const active = value === o.value;
          const disabled = available ? !available.includes(o.value) : false;
          const Icon = o.icon;
          return (
            <label
              key={o.value}
              className={cn(
                'flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 text-sm font-medium transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary-500/40',
                disabled ? 'cursor-not-allowed text-ink-300' : 'cursor-pointer',
                active ? 'bg-white text-primary-700 shadow-sm' : !disabled && 'text-ink-600 hover:text-ink-900'
              )}>
              
              <input type="radio" name="consult-type" value={o.value} checked={active} disabled={disabled} onChange={() => onChange(o.value)} className="sr-only" />
              <Icon className="h-4 w-4" aria-hidden />
              {o.label}
            </label>);

        })}
      </div>
    </fieldset>);

}