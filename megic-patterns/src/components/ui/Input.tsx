import React, { useId } from 'react';
import { CircleAlertIcon } from 'lucide-react';
import { cn } from '../../utils/cn';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightSlot?: React.ReactNode;
  labelAction?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
{ label, hint, error, leftIcon, rightSlot, labelAction, className, id, required, ...props },
ref)
{
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-message`;

  return (
    <div className="flex flex-col gap-1.5">
      {(label || labelAction) &&
      <div className="flex items-center justify-between gap-3">
          {label &&
        <label htmlFor={inputId} className="text-sm font-medium text-ink-800">
              {label}
              {required &&
          <span className="ml-0.5 text-danger-600" aria-hidden>
                  *
                </span>
          }
            </label>
        }
          {labelAction}
        </div>
      }
      <div className="relative">
        {leftIcon &&
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400 [&_svg]:h-4 [&_svg]:w-4">
            {leftIcon}
          </span>
        }
        <input
          ref={ref}
          id={inputId}
          required={required}
          aria-required={required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? messageId : undefined}
          className={cn(
            'h-11 w-full rounded-lg border bg-white px-3.5 text-sm text-ink-900 placeholder:text-ink-400 transition-[border-color,box-shadow] duration-150 focus:outline-none focus:ring-4 disabled:cursor-not-allowed disabled:bg-canvas disabled:text-ink-500',
            leftIcon && 'pl-10',
            rightSlot && 'pr-12',
            error ?
            'border-danger-600 focus:border-danger-600 focus:ring-danger-600/15' :
            'border-line-strong hover:border-ink-300 focus:border-primary-500 focus:ring-primary-500/15',
            className
          )}
          {...props} />
        
        {rightSlot && <span className="absolute right-1 top-1/2 -translate-y-1/2">{rightSlot}</span>}
      </div>
      {error ?
      <p id={messageId} className="flex items-center gap-1.5 text-xs font-medium text-danger-700">
          <CircleAlertIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {error}
        </p> :

      hint &&
      <p id={messageId} className="text-xs text-ink-500">
            {hint}
          </p>

      }
    </div>);

});