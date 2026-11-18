"use client";

import type { LucideIcon } from "lucide-react";
import { CircleCheck } from "lucide-react";
import { cn } from "cn";

// Radio cards for choices with ≤ 5 options (UI rules §5): native radios inside labels, so arrow
// keys and screen readers work without extra ARIA.

export type Choice<T extends string> = { value: T; label: string; icon?: LucideIcon; hint?: string };

export function ChoiceCards<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
  optional,
  columns = 2,
  describedBy,
}: {
  legend: string;
  name: string;
  options: Choice<T>[];
  value: T | "";
  onChange: (value: T) => void;
  optional?: boolean;
  columns?: 2 | 3 | 4;
  describedBy?: string;
}) {
  return (
    <fieldset aria-describedby={describedBy}>
      <legend className="mb-2 text-sm font-medium">
        {legend}
        {optional && <span className="font-normal text-muted-foreground"> (optional)</span>}
      </legend>
      <div
        className={cn(
          "grid gap-2",
          columns === 2 && "grid-cols-1 min-[360px]:grid-cols-2",
          columns === 3 && "grid-cols-1 min-[400px]:grid-cols-3",
          columns === 4 && "grid-cols-2 sm:grid-cols-4",
        )}
      >
        {options.map(({ value: option, label, icon: Icon, hint }) => (
          <label
            key={option}
            className={cn(
              "flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-border-strong bg-card px-3 py-2",
              "hover:border-brand hover:bg-accent",
              "has-checked:border-2 has-checked:border-primary has-checked:bg-brand-soft",
              "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
            )}
          >
            <input type="radio" name={name} value={option} checked={value === option} onChange={() => onChange(option)} className="sr-only" />
            {Icon && <Icon className="size-5 shrink-0 text-brand" aria-hidden />}
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{label}</span>
              {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
            </span>
            {value === option && <CircleCheck className="size-4 shrink-0 text-primary" aria-hidden />}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
