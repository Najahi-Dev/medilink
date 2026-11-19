import React, { useId } from 'react';
import { CircleAlertIcon } from 'lucide-react';
import { cn } from '../../utils/cn';

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
  error?: string;
}

export function Textarea({ label, hint, error, required, maxLength, value, className, id, ...props }: TextareaProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const length = typeof value === 'string' ? value.length : 0;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={fieldId} className="text-sm font-medium text-ink-800">
          {label}
          {required &&
          <span className="ml-0.5 text-danger-600" aria-hidden>
              *
            </span>
          }
        </label>
        {maxLength &&
        <span className="text-xs tabular-nums text-ink-500" aria-hidden>
            {length}/{maxLength}
          </span>
        }
      </div>
      <textarea
        id={fieldId}
        value={value}
        maxLength={maxLength}
        required={required}
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${fieldId}-msg` : undefined}
        className={cn(
          'min-h-[104px] w-full resize-y rounded-lg border bg-white px-3.5 py-3 text-sm text-ink-900 placeholder:text-ink-400 transition-[border-color,box-shadow] duration-150 focus:outline-none focus:ring-4',
          error ? 'border-danger-600 focus:ring-danger-600/15' : 'border-line-strong hover:border-ink-300 focus:border-primary-500 focus:ring-primary-500/15',
          className
        )}
        {...props} />
      
      {error ?
      <p id={`${fieldId}-msg`} className="flex items-center gap-1.5 text-xs font-medium text-danger-700">
          <CircleAlertIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {error}
        </p> :

      hint &&
      <p id={`${fieldId}-msg`} className="text-xs text-ink-500">
            {hint}
          </p>

      }
    </div>);

}