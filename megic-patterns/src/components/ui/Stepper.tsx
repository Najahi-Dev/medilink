import React from 'react';
import { CheckIcon } from 'lucide-react';
import { cn } from '../../utils/cn';

interface Step {
  label: string;
  description?: string;
}

interface StepperProps {
  steps: Step[];
  current: number;
  ariaLabel?: string;
}

export function Stepper({ steps, current, ariaLabel = 'Progress' }: StepperProps) {
  const next = steps[current + 1];
  return (
    <nav aria-label={ariaLabel}>
      <ol className="hidden items-start md:flex">
        {steps.map((step, i) => {
          const state = i < current ? 'complete' : i === current ? 'current' : 'upcoming';
          return (
            <li key={step.label} className="relative flex flex-1 flex-col items-center text-center" aria-current={state === 'current' ? 'step' : undefined}>
              {i < steps.length - 1 &&
              <span
                className={cn(
                  'absolute left-[calc(50%+24px)] right-[calc(-50%+24px)] top-4 h-0.5 rounded-full transition-colors duration-200',
                  i < current ? 'bg-primary-600' : 'bg-line'
                )}
                aria-hidden />

              }
              <span
                className={cn(
                  'relative grid h-8 w-8 place-items-center rounded-full text-sm font-semibold transition-colors duration-200',
                  state === 'complete' && 'bg-primary-600 text-white',
                  state === 'current' && 'border-2 border-primary-600 bg-white text-primary-700',
                  state === 'upcoming' && 'border border-line-strong bg-white text-ink-500'
                )}>
                
                {state === 'complete' ? <CheckIcon className="h-4 w-4" aria-hidden /> : i + 1}
                <span className="sr-only">{state === 'complete' ? ', completed' : state === 'current' ? ', current step' : ''}</span>
              </span>
              <span className={cn('mt-2.5 text-sm font-medium', state === 'upcoming' ? 'text-ink-500' : 'text-ink-900')}>{step.label}</span>
              {step.description && <span className="mt-0.5 max-w-[150px] text-xs text-ink-500">{step.description}</span>}
            </li>);

        })}
      </ol>

      <div className="md:hidden">
        <div className="flex gap-1.5" aria-hidden>
          {steps.map((step, i) =>
          <span key={step.label} className={cn('h-1.5 flex-1 rounded-full transition-colors duration-200', i <= current ? 'bg-primary-600' : 'bg-line')} />
          )}
        </div>
        <p className="mt-3 text-base font-semibold text-ink-900" aria-current="step">
          {steps[current].label}
        </p>
        <p className="text-sm text-ink-500">{next ? `Next: ${next.label}` : 'Last step'}</p>
      </div>
    </nav>);

}