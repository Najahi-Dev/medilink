"use client";

import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import type { BookingDay } from "@/lib/clinic-data";
import { formatLongDate, formatMonth, formatWeekday } from "@/lib/format";

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Horizontally swipeable date picker. Native radios give arrow-key navigation and
 * screen-reader semantics for free; mouse users get scroll buttons instead of swiping.
 */
export function DateStrip({
  days,
  selectedKey,
  onSelect,
}: {
  days: BookingDay[];
  selectedKey: string;
  onSelect: (key: string) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);

  // Keep the selected day centred in view, e.g. after "Show next available day".
  useEffect(() => {
    const s = scroller.current;
    const el = s?.querySelector<HTMLElement>("[data-selected=true]");
    if (!s || !el) return;
    s.scrollTo({
      left: el.offsetLeft - s.clientWidth / 2 + el.clientWidth / 2,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  }, [selectedKey]);

  const scrollBy = (dir: 1 | -1) =>
    scroller.current?.scrollBy({
      left: dir * scroller.current.clientWidth * 0.8,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <h2 id="date-label" className="text-base font-semibold">
          Date
        </h2>
        <div className="hidden gap-1 pointer-fine:flex">
          <Button variant="outline" size="icon-sm" aria-label="Earlier dates" onClick={() => scrollBy(-1)}>
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="icon-sm" aria-label="Later dates" onClick={() => scrollBy(1)}>
            <ChevronRight />
          </Button>
        </div>
      </div>
      <div
        ref={scroller}
        role="radiogroup"
        aria-labelledby="date-label"
        className="relative -mx-4 mt-3 flex snap-x gap-2 overflow-x-auto scroll-px-4 px-4 py-1 scrollbar-none sm:-mx-1 sm:scroll-px-1 sm:px-1"
      >
        {days.map((day, i) => {
          const selected = day.key === selectedKey;
          const open = day.slots.some((s) => s.available);
          return (
            <label
              key={day.key}
              data-selected={selected}
              className={cn(
                "relative flex h-[4.75rem] w-[4.25rem] shrink-0 cursor-pointer snap-start flex-col items-center justify-center gap-0.5 rounded-xl border transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                selected
                  ? "border-primary bg-primary text-primary-foreground"
                  : open
                    ? "border-border-strong bg-card hover:border-brand hover:bg-accent"
                    : "border-border bg-surface-subtle text-status-booked-fg",
              )}
            >
              <input
                type="radio"
                name="booking-date"
                value={day.key}
                checked={selected}
                onChange={() => onSelect(day.key)}
                className="sr-only"
                aria-label={`${formatLongDate(day.date)}${open ? "" : ", fully booked"}`}
              />
              <span className="text-xs font-medium" aria-hidden>
                {i === 0 ? "Today" : formatWeekday(day.date)}
              </span>
              <span className="tabular text-xl leading-none font-semibold" aria-hidden>
                {day.date.getDate()}
              </span>
              <span className="text-xs" aria-hidden>
                {formatMonth(day.date)}
              </span>
              {open && !selected && (
                <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-available" aria-hidden />
              )}
            </label>
          );
        })}
      </div>
    </div>
  );
}

export function DateStripSkeleton() {
  return (
    <div aria-hidden>
      <div className="h-6 w-12 rounded bg-muted" />
      <div className="mt-3 flex gap-2 overflow-hidden py-1">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="h-[4.75rem] w-[4.25rem] shrink-0 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    </div>
  );
}
