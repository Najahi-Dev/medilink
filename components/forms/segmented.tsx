"use client";

import { cn } from "cn";

// A short set of choices (5 or fewer, UI rules §5) as one joined row of pills, e.g. "All / In person
// / Video". Native radios inside labels: arrow keys move between them, screen readers read a group.
// The selected pill is filled and bold, so the choice never relies on colour alone.

export type Segment<T extends string> = { value: T; label: string };

export function Segmented<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
  className,
}: {
  legend: string;
  name: string;
  options: Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <fieldset className={cn("min-w-0 space-y-2", className)}>
      <legend className="mb-2 text-sm leading-none font-medium">{legend}</legend>
      <div className="flex h-12 w-full gap-1 rounded-lg border border-input bg-card p-1 pointer-fine:h-11 dark:bg-input/30">
        {options.map((o) => {
          const on = value === o.value;
          return (
            <label
              key={o.value}
              className={cn(
                "flex min-w-0 flex-1 cursor-pointer items-center justify-center truncate rounded-md px-2 text-sm transition-colors",
                "has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-ring",
                on ? "bg-primary font-semibold text-primary-foreground" : "font-medium text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              <input type="radio" name={name} value={o.value} checked={on} onChange={() => onChange(o.value)} className="sr-only" />
              {o.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
