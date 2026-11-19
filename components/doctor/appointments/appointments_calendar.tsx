"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Video } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { formatDayKey, formatTime } from "@/lib/format";
import type { DoctorAppointmentRow } from "@/app/doctor/appointments/page";

const START = 8 * 60;
const END = 18 * 60;
const HOUR_PX = 64;
const hours = Array.from({ length: (END - START) / 60 }, (_, i) => i + 8);

const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const minutes = (iso: string) => {
  const d = new Date(iso);
  return d.getHours() * 60 + d.getMinutes();
};
const y = (value: number) => ((value - START) / 60) * HOUR_PX;

const mondayOf = (date: Date) => {
  const result = new Date(date);
  const offset = (result.getDay() + 6) % 7;
  result.setDate(result.getDate() - offset);
  return result;
};

export function AppointmentsCalendar({
  rows,
  loading,
}: {
  rows: DoctorAppointmentRow[];
  loading: boolean;
}) {
  const [mode, setMode] = useState<"day" | "week">("week");
  const [anchor, setAnchor] = useState(() => new Date());

  const days = useMemo(() => {
    if (mode === "day") return [new Date(anchor)];
    const monday = mondayOf(anchor);
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + index);
      return date;
    });
  }, [anchor, mode]);

  const visibleRows = useMemo(() => {
    const keys = new Set(days.map((day) => `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`));
    return rows.filter((row) => keys.has(keyOf(row.startsAt)));
  }, [days, rows]);

  const step = mode === "week" ? 7 : 1;
  const move = (offset: number) =>
    setAnchor((current) => {
      const next = new Date(current);
      next.setDate(next.getDate() + offset);
      return next;
    });

  const calendarKey = (date: Date) =>
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

  const label = mode === "week"
    ? `${formatDayKey(calendarKey(days[0]))} - ${formatDayKey(calendarKey(days[6]))}`
    : days[0].toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm" aria-label="Appointments calendar">
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3 sm:px-5">
        <div className="flex items-center gap-1">
          <Button type="button" variant="ghost" size="icon" onClick={() => move(-step)} aria-label={`Previous ${mode}`}>
            <ChevronLeft aria-hidden />
          </Button>
          <Button type="button" variant="ghost" size="icon" onClick={() => move(step)} aria-label={`Next ${mode}`}>
            <ChevronRight aria-hidden />
          </Button>
          <Button type="button" variant="outline" size="sm" className="ml-1 h-12 pointer-fine:h-9" onClick={() => setAnchor(new Date())}>
            Today
          </Button>
        </div>
        <p className="text-base font-semibold tabular" aria-live="polite">{label}</p>
        <div className="ml-auto flex gap-1 rounded-xl border border-border bg-card p-1" role="radiogroup" aria-label="Calendar range">
          {(["day", "week"] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={mode === value}
              onClick={() => setMode(value)}
              className={cn(
                "h-12 rounded-lg px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-fine:h-9",
                mode === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {value === "day" ? "Day" : "Week"}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="h-96 animate-pulse bg-muted/40" role="status" aria-label="Loading appointments" />
      ) : (
        <div className="overflow-x-auto">
          <div className={cn("flex", mode === "week" && "min-w-[860px]")}>
            <div className="w-16 shrink-0 border-r border-border">
              <div className="h-12 border-b border-border" />
              <div className="relative" style={{ height: hours.length * HOUR_PX }}>
                {hours.map((hour) => (
                  <span
                    key={hour}
                    className="absolute right-2 -translate-y-2 text-xs tabular text-muted-foreground"
                    style={{ top: y(hour * 60) }}
                  >
                    {pad(hour)}:00
                  </span>
                ))}
              </div>
            </div>

            {days.map((day) => {
              const key = `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
              const items = visibleRows.filter((row) => keyOf(row.startsAt) === key);
              const today = key === `${new Date().getFullYear()}-${pad(new Date().getMonth() + 1)}-${pad(new Date().getDate())}`;
              return (
                <div key={key} className="min-w-0 flex-1 border-r border-border last:border-r-0">
                  <div className={cn("flex h-12 flex-col items-center justify-center border-b border-border", today && "bg-brand-soft")}>
                    <span className={cn("text-xs font-medium", today ? "text-primary-strong" : "text-muted-foreground")}>
                      {day.toLocaleDateString("en-US", { weekday: "short" })}
                    </span>
                    <span className={cn("text-sm font-semibold tabular", today ? "text-primary-strong" : "text-foreground")}>
                      {day.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </span>
                  </div>
                  <div className="relative" style={{ height: hours.length * HOUR_PX }}>
                    {hours.map((hour) => (
                      <div key={hour} className="absolute inset-x-0 border-t border-border/70" style={{ top: y(hour * 60) }} aria-hidden />
                    ))}
                    {items.map((row) => {
                      const top = y(minutes(row.startsAt));
                      const duration = row.endsAt
                        ? Math.max(30, (new Date(row.endsAt).getTime() - new Date(row.startsAt).getTime()) / 60000)
                        : 30;
                      const height = Math.max(28, (duration / 60) * HOUR_PX - 4);
                      return (
                        <Link
                          key={row._id}
                          href={["confirmed", "arrived", "in_progress", "completed"].includes(row.status)
                            ? `/doctor/appointments/${row._id}/consultation`
                            : `/doctor/appointments/${row._id}`}
                          aria-label={`${row.patientId?.name ?? "Patient"}, ${formatTime(row.startsAt)}, ${row.status}`}
                          className={cn(
                            "absolute inset-x-1 overflow-hidden rounded-lg border-l-4 px-2 py-1 text-left text-xs shadow-sm transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                            row.status === "cancelled" && "line-through opacity-70",
                            row.status === "confirmed" ? "border-l-status-conf-border bg-status-conf-bg text-status-conf-fg" :
                              row.status === "pending" ? "border-l-status-pend-border bg-status-pend-bg text-status-pend-fg" :
                                row.status === "cancelled" || row.status === "no_show" ? "border-l-status-canc-border bg-status-canc-bg text-status-canc-fg" :
                                  "border-l-status-avail-border bg-status-avail-bg text-status-avail-fg",
                          )}
                          style={{ top: top + 2, height }}
                        >
                          <span className="flex items-center gap-1 font-semibold">
                            <span className="tabular">{formatTime(row.startsAt)}</span>
                            {row.consultationType === "online" && <Video className="size-3.5 shrink-0" aria-hidden />}
                            <span className="truncate">{row.patientId?.name ?? "Patient"}</span>
                          </span>
                          {height > 40 && <span className="block truncate opacity-80">{row.reason || "Consultation"}</span>}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}