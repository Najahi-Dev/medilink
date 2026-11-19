"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "cn";
import { buttonVariants, Button } from "@/components/ui/button";
import { formatDayKeyLong, formatCount } from "@/lib/format";
import type { DashboardAppointment } from "@/app/doctor/page";

const pad = (value: number) => String(value).padStart(2, "0");
const keyOf = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export function MiniCalendarCard({ appointments }: { appointments: DashboardAppointment[] }) {
  const today = new Date();
  const [selected, setSelected] = useState(today);
  const [month, setMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1));

  const days = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const start = new Date(first);
    start.setDate(start.getDate() - ((first.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return date;
    });
  }, [month]);

  const selectedKey = keyOf(selected);
  const dayAppointments = appointments.filter((appointment) => appointment.startsAt.slice(0, 10) === selectedKey);

  const moveMonth = (offset: number) =>
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-sm" aria-label="Calendar">
      <div className="mb-2 flex items-center justify-between gap-2">
        <Button type="button" variant="ghost" size="icon" onClick={() => moveMonth(-1)} aria-label="Previous month">
          <ChevronLeft aria-hidden />
        </Button>
        <p className="font-semibold tabular" aria-live="polite">
          {month.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
        </p>
        <Button type="button" variant="ghost" size="icon" onClick={() => moveMonth(1)} aria-label="Next month">
          <ChevronRight aria-hidden />
        </Button>
      </div>
      <div className="grid grid-cols-7 overflow-hidden rounded-lg border border-border" role="grid" aria-label="Appointment calendar">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
          <div key={day} role="columnheader" className="border-b border-border bg-muted/40 py-2 text-center text-xs font-semibold text-muted-foreground">
            {day}
          </div>
        ))}
        {days.map((date) => {
          const key = keyOf(date);
          const hasAppointments = appointments.some((appointment) => appointment.startsAt.slice(0, 10) === key);
          const selectedDay = key === selectedKey;
          const outsideMonth = date.getMonth() !== month.getMonth();
          return (
            <button
              key={key}
              type="button"
              role="gridcell"
              aria-selected={selectedDay}
              onClick={() => setSelected(date)}
              className={cn(
                "relative grid aspect-square min-h-12 place-items-center border-r border-b border-border text-sm tabular transition-colors focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring",
                outsideMonth && "text-muted-foreground",
                selectedDay ? "bg-primary text-primary-foreground" : "hover:bg-accent",
              )}
            >
              {date.getDate()}
              {hasAppointments && (
                <span aria-hidden className={cn("absolute bottom-1 size-1.5 rounded-full", selectedDay ? "bg-primary-foreground" : "bg-brand")} />
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold tabular">{formatDayKeyLong(selectedKey)}</p>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {formatCount(dayAppointments.length)} appointment{dayAppointments.length === 1 ? "" : "s"}
          </p>
        </div>
        <Link href={`/doctor/appointments?view=calendar&mode=day&date=${selectedKey}`} className={cn(buttonVariants({ variant: "link", size: "sm" }), "shrink-0")}>
          Open day
        </Link>
      </div>
    </section>
  );
}
