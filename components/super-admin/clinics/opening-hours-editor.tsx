"use client";

import { cn } from "cn";
import { Input } from "@/components/ui/input";
import { formatDayOfWeek } from "@/lib/format";
import type { OpeningHour } from "./types";

// Opening hours: one row per weekday with an Open switch and opening / closing times.
export function OpeningHoursEditor({
  value,
  onChange,
  invalidDays = [],
  hideLegend = false,
}: {
  value: OpeningHour[];
  onChange: (value: OpeningHour[]) => void;
  /** Days whose closing time isn't after the opening time. */
  invalidDays?: number[];
  /** Keep the legend for screen readers only, when a visible heading already says "Opening hours". */
  hideLegend?: boolean;
}) {
  const update = (dayOfWeek: number, patch: Partial<OpeningHour>) =>
    onChange(value.map((row) => (row.dayOfWeek === dayOfWeek ? { ...row, ...patch } : row)));

  return (
    <fieldset>
      <legend className={cn("mb-2 text-sm font-medium", hideLegend && "sr-only")}>Opening hours</legend>
      <ul className="divide-y rounded-xl border">
        {value.map((row) => {
          const day = formatDayOfWeek(row.dayOfWeek);
          const open = !row.isClosed;
          const invalid = invalidDays.includes(row.dayOfWeek);
          return (
            <li key={row.dayOfWeek} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2">
              <label className="flex min-h-12 w-36 cursor-pointer items-center gap-3 text-base">
                <input
                  type="checkbox"
                  checked={open}
                  onChange={(e) => update(row.dayOfWeek, { isClosed: !e.currentTarget.checked })}
                  className="size-5 shrink-0 accent-primary"
                  aria-describedby={`hours-${row.dayOfWeek}-state`}
                />
                <span className="font-medium">{day}</span>
              </label>
              {open ? (
                <div className="flex flex-1 items-center gap-2">
                  <Input
                    type="time"
                    aria-label={`${day} opening time`}
                    value={row.open}
                    onChange={(e) => update(row.dayOfWeek, { open: e.currentTarget.value })}
                    aria-invalid={invalid || undefined}
                    className={cn("tabular min-w-0 flex-1 sm:max-w-36")}
                  />
                  <span className="text-muted-foreground" aria-hidden>
                    to
                  </span>
                  <Input
                    type="time"
                    aria-label={`${day} closing time`}
                    value={row.close}
                    onChange={(e) => update(row.dayOfWeek, { close: e.currentTarget.value })}
                    aria-invalid={invalid || undefined}
                    className="tabular min-w-0 flex-1 sm:max-w-36"
                  />
                </div>
              ) : (
                <span id={`hours-${row.dayOfWeek}-state`} className="flex-1 text-sm text-muted-foreground">
                  Closed
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
