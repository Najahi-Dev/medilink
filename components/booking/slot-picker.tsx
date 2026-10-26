"use client";

import { motion } from "motion/react";
import { CalendarX2, Check, Moon, Sun, Sunrise } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { PERIODS, type Slot } from "@/lib/clinic-data";
import { formatMinutes } from "@/lib/format";

const PERIOD_ICONS = { morning: Sunrise, afternoon: Sun, evening: Moon };

export function SlotPicker({
  slots,
  selected,
  onSelect,
  onNextAvailable,
}: {
  slots: Slot[];
  selected: number | null;
  onSelect: (minutes: number) => void;
  onNextAvailable?: () => void;
}) {
  if (!slots.some((s) => s.available)) {
    return (
      <div role="status" className="rounded-xl border border-dashed bg-card px-4 py-8 text-center">
        <CalendarX2 className="mx-auto size-8 text-muted-foreground" aria-hidden />
        <p className="mt-3 font-medium">No times left on this day</p>
        <p className="mt-1 text-sm text-muted-foreground">New appointments open every morning.</p>
        {onNextAvailable && (
          <Button variant="outline" className="mt-4" onClick={onNextAvailable}>
            Show next available day
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {PERIODS.map((period) => {
        const periodSlots = slots.filter((s) => s.period === period.id);
        const open = periodSlots.filter((s) => s.available).length;
        const Icon = PERIOD_ICONS[period.id];
        const headingId = `period-${period.id}`;
        return (
          <div key={period.id} role="group" aria-labelledby={headingId}>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <Icon className="size-4 text-brand" aria-hidden />
              <h3 id={headingId} className="font-sans text-sm font-semibold">
                {period.label}
              </h3>
              <span className="tabular text-sm text-muted-foreground">
                {formatMinutes(period.from)} – {formatMinutes(period.to)}
              </span>
              <span className="tabular ml-auto text-xs font-medium text-muted-foreground">
                {open} open
              </span>
            </div>
            {/* auto-fill keeps every slot ≥104px wide: 2 columns on small phones, more as space allows */}
            <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2">
              {periodSlots.map((slot) => {
                const isSelected = slot.minutes === selected;
                const label = formatMinutes(slot.minutes);
                return (
                  <button
                    key={slot.minutes}
                    type="button"
                    aria-pressed={slot.available ? isSelected : undefined}
                    aria-disabled={!slot.available || undefined}
                    onClick={() => slot.available && onSelect(slot.minutes)}
                    className={cn(
                      "tabular relative flex h-12 items-center justify-center rounded-lg border text-sm font-medium tracking-[0.005em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                      !slot.available &&
                        "cursor-not-allowed border-status-booked-border bg-status-booked-bg text-status-booked-fg line-through",
                      slot.available &&
                        (isSelected
                          ? "border-2 border-primary text-primary-foreground"
                          : "border-border-strong bg-card hover:border-brand hover:bg-accent hover:text-accent-foreground"),
                    )}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="slot-highlight"
                        className="absolute inset-0 rounded-[inherit] bg-primary"
                        transition={{ type: "spring", bounce: 0, duration: 0.3 }}
                      />
                    )}
                    <span className="relative flex items-center gap-1.5">
                      {isSelected && <Check className="size-3.5" aria-hidden />}
                      {label}
                    </span>
                    {!slot.available && <span className="sr-only">, unavailable</span>}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function SlotPickerSkeleton() {
  return (
    <div className="space-y-3" aria-hidden>
      <div className="h-5 w-40 rounded bg-muted" />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    </div>
  );
}
