import React from 'react';
import { CircleCheckIcon, CircleIcon } from 'lucide-react';
import { cn } from '../../utils/cn';

export function PasswordRules({ rules }: {rules: {label: string;met: boolean;}[];}) {
  return (
    <ul className="space-y-1.5 rounded-lg border border-line bg-canvas p-3.5" aria-label="Password requirements">
      {rules.map((r) =>
      <li key={r.label} className={cn('flex items-center gap-2 text-sm transition-colors duration-150', r.met ? 'text-success-700' : 'text-ink-600')}>
          {r.met ? <CircleCheckIcon className="h-4 w-4 shrink-0" aria-hidden /> : <CircleIcon className="h-4 w-4 shrink-0 text-ink-300" aria-hidden />}
          {r.label}
          <span className="sr-only">{r.met ? '(met)' : '(not met)'}</span>
        </li>
      )}
    </ul>);

}