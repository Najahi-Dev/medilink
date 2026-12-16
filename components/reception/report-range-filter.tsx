"use client";

import { useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "cn";
import { DateField } from "@/components/forms/date-time-picker";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { formatCount } from "@/lib/format";

// Date range selector for Reception reports (RC-7): supports single-day browsing (prev/next) as
// well as custom From/To ranges and quick presets (Today, Yesterday, Last 7 days, Last 30 days).

const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const diffDays = (start: string, end: string) =>
  Math.round((new Date(`${end}T00:00:00Z`).getTime() - new Date(`${start}T00:00:00Z`).getTime()) / 86_400_000) + 1;

const chip = (on: boolean) =>
  cn(
    "inline-flex h-12 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap select-none pointer-fine:h-10",
    "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
    on ? "border-2 border-primary bg-brand-soft text-primary" : "border-border-strong bg-card text-foreground hover:bg-accent",
  );

export function ReceptionReportRange({
  range,
}: {
  range: { startDate: string; endDate: string; today: string; maxDays: number };
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const { startDate, endDate, today, maxDays } = range;
  const singleDay = startDate === endDate;

  const navigate = (nextStart: string, nextEnd: string) => {
    const query =
      nextStart === today && nextEnd === today
        ? ""
        : `?startDate=${encodeURIComponent(nextStart)}&endDate=${encodeURIComponent(nextEnd)}`;
    startTransition(() => router.replace(`${pathname}${query}`, { scroll: false }));
  };

  const onFromChange = (value: string) => {
    if (!value) return;
    let nextEnd = endDate;
    if (value > nextEnd) {
      nextEnd = value;
    } else if (diffDays(value, nextEnd) > maxDays) {
      const capped = addDays(value, maxDays - 1);
      nextEnd = capped < today ? capped : today;
    }
    navigate(value, nextEnd);
  };

  const onToChange = (value: string) => {
    if (!value) return;
    let nextStart = startDate;
    if (value < nextStart) {
      nextStart = value;
    } else if (diffDays(nextStart, value) > maxDays) {
      nextStart = addDays(value, -(maxDays - 1));
    }
    navigate(nextStart, value);
  };

  const presets = [
    { label: "Today", start: today, end: today },
    { label: "Yesterday", start: addDays(today, -1), end: addDays(today, -1) },
    { label: "Last 7 days", start: addDays(today, -6), end: today },
    { label: "Last 30 days", start: addDays(today, -29), end: today },
  ];

  return (
    <div
      className={cn("space-y-4 rounded-2xl border bg-card p-4 sm:p-6", pending && "opacity-80")}
      aria-busy={pending || undefined}
    >
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Date range</legend>
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-end">
          <div className="flex flex-wrap gap-2">
            {presets.map((preset) => {
              const on = startDate === preset.start && endDate === preset.end;
              return (
                <label key={preset.label} className={chip(on)}>
                  <input
                    type="radio"
                    name="reception-report-period"
                    className="sr-only"
                    checked={on}
                    onChange={() => navigate(preset.start, preset.end)}
                  />
                  {preset.label}
                </label>
              );
            })}
          </div>

          <div className="flex flex-wrap items-end gap-2">
            {singleDay && (
              <Button
                variant="outline"
                size="icon"
                onClick={() => {
                  const prev = addDays(startDate, -1);
                  navigate(prev, prev);
                }}
                aria-label="Previous day"
              >
                <ChevronLeft aria-hidden />
              </Button>
            )}
            <div className="grid min-w-0 flex-1 grid-cols-2 gap-3 sm:w-[24rem] sm:flex-none">
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="reception-report-from">From</Label>
                <DateField
                  key={`from-${startDate}`}
                  id="reception-report-from"
                  className="tabular"
                  defaultValue={startDate}
                  max={today}
                  onValueChange={onFromChange}
                />
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="reception-report-to">To</Label>
                <DateField
                  key={`to-${endDate}`}
                  id="reception-report-to"
                  className="tabular"
                  defaultValue={endDate}
                  max={today}
                  onValueChange={onToChange}
                />
              </div>
            </div>
            {singleDay && (
              <Button
                variant="outline"
                size="icon"
                disabled={startDate >= today}
                onClick={() => {
                  const next = addDays(startDate, 1);
                  navigate(next, next);
                }}
                aria-label="Next day"
              >
                <ChevronRight aria-hidden />
              </Button>
            )}
            <span aria-live="polite" className="flex size-12 items-center justify-center">
              {pending && <Loader size="sm" label="Updating the report" />}
            </span>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Choose a single day or any date range up to {formatCount(maxDays)} days, in clinic time.
        </p>
      </fieldset>
    </div>
  );
}
