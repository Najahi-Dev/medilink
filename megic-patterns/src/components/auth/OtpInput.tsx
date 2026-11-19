import React, { useEffect, useRef } from 'react';
import { cn } from '../../utils/cn';

interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  length?: number;
  error?: boolean;
  autoFocus?: boolean;
  disabled?: boolean;
}

export function OtpInput({ value, onChange, label, length = 6, error = false, autoFocus = true, disabled = false }: OtpInputProps) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (autoFocus) refs.current[Math.min(value.length, length - 1)]?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoFocus]);

  const focus = (i: number) => refs.current[Math.max(0, Math.min(i, length - 1))]?.focus();

  const handleChange = (i: number, raw: string) => {
    const digits = raw.replace(/\D/g, '');
    if (!digits) return;
    const next = (value.slice(0, i) + digits).slice(0, length);
    onChange(next);
    focus(next.length);
  };

  const handleKeyDown = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      if (value[i]) {
        onChange(value.slice(0, i));
      } else if (i > 0) {
        onChange(value.slice(0, i - 1));
        focus(i - 1);
      }
    } else if (e.key === 'ArrowLeft') {
      focus(i - 1);
    } else if (e.key === 'ArrowRight' && i < value.length) {
      focus(i + 1);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const digits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (!digits) return;
    onChange(digits);
    focus(digits.length);
  };

  return (
    <div role="group" aria-label={label} className="flex justify-between gap-2 sm:gap-3">
      {Array.from({ length }, (_, i) =>
      <input
        key={i}
        ref={(el) => {
          refs.current[i] = el;
        }}
        type="text"
        inputMode="numeric"
        autoComplete={i === 0 ? 'one-time-code' : 'off'}
        maxLength={length}
        disabled={disabled}
        value={value[i] ?? ''}
        aria-label={`Digit ${i + 1} of ${length}`}
        aria-invalid={error || undefined}
        onFocus={() => {
          if (i > value.length) focus(value.length);
        }}
        onChange={(e) => handleChange(i, e.target.value)}
        onKeyDown={(e) => handleKeyDown(i, e)}
        onPaste={handlePaste}
        className={cn(
          'h-14 w-11 min-w-0 flex-1 rounded-lg border bg-white text-center text-2xl font-semibold tabular-nums text-ink-900 transition-[border-color,box-shadow] duration-150 focus:outline-none focus:ring-4 disabled:bg-canvas sm:w-14 sm:flex-none',
          error ?
          'border-danger-600 focus:ring-danger-600/15' :
          value[i] ?
          'border-primary-500 focus:ring-primary-500/15' :
          'border-line-strong focus:border-primary-500 focus:ring-primary-500/15'
        )} />

      )}
    </div>);

}