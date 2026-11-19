import React, { useState } from 'react';
import { StarIcon } from 'lucide-react';
import { cn } from '../../utils/cn';

const labels = ['Very poor', 'Poor', 'Okay', 'Good', 'Excellent'];

export function StarRating({ value, onChange, error }: {value: number;onChange: (v: number) => void;error?: string;}) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-ink-800">
        Your rating<span className="ml-0.5 text-danger-600" aria-hidden>*</span>
      </legend>
      <div className="flex items-center gap-3">
        <div className="flex" onMouseLeave={() => setHover(0)}>
          {labels.map((label, i) => {
            const n = i + 1;
            return (
              <label key={label} className="cursor-pointer p-1 has-[:focus-visible]:rounded-md has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary-500/40" onMouseEnter={() => setHover(n)}>
                <input type="radio" name="rating" value={n} checked={value === n} onChange={() => onChange(n)} className="sr-only" aria-label={`${n} star${n > 1 ? 's' : ''}, ${label}`} />
                <StarIcon className={cn('h-8 w-8 transition-colors duration-100', n <= shown ? 'fill-pending-dot text-pending-dot' : 'text-line-strong')} aria-hidden />
              </label>);

          })}
        </div>
        <span className="text-sm font-medium text-ink-700">{shown ? labels[shown - 1] : 'Tap to rate'}</span>
      </div>
      {error && <p className="mt-1 text-xs font-medium text-danger-700">{error}</p>}
    </fieldset>);

}