"use client";

import { cn } from "cn";
import { formatCount } from "@/lib/format";
import type { DashboardAppointment } from "@/app/doctor/page";

export function WeeklyAppointmentsChart({
  appointments,
  todayKey,
}: {
  appointments: DashboardAppointment[];
  todayKey: string;
}) {
  const start = new Date(`${todayKey}T00:00:00Z`);
  const mondayOffset = (start.getUTCDay() + 6) % 7;
  start.setUTCDate(start.getUTCDate() - mondayOffset);
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + index);
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
    const dayAppointments = appointments.filter((appointment) => appointment.startsAt.slice(0, 10) === key);
    return {
      key,
      label: date.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
      completed: dayAppointments.filter((appointment) => appointment.status === "completed").length,
      confirmed: dayAppointments.filter((appointment) => ["confirmed", "arrived", "in_progress"].includes(appointment.status)).length,
      pending: dayAppointments.filter((appointment) => appointment.status === "pending").length,
    };
  });
  const max = Math.max(1, ...days.map((day) => day.completed + day.confirmed + day.pending));
  const total = days.reduce((sum, day) => sum + day.completed + day.confirmed + day.pending, 0);

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-sm" aria-labelledby="week-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="week-title" className="text-base font-semibold">This week</h2>
          <p className="mt-1 text-sm text-muted-foreground tabular">{formatCount(total)} appointments</p>
        </div>
        <ul className="flex flex-wrap gap-3 text-xs text-muted-foreground" aria-label="Chart legend">
          <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-status-booked-fg" />Completed</li>
          <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-status-conf-fg" />Confirmed</li>
          <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-status-pend-fg" />Pending</li>
        </ul>
      </div>
      <div className="mt-5 grid h-64 grid-cols-7 items-end gap-2 border-b border-border" aria-label="Weekly appointment chart">
        {days.map((day) => {
          const totalHeight = day.completed + day.confirmed + day.pending;
          const height = (totalHeight / max) * 220;
          return (
            <div key={day.key} className="flex h-full flex-col justify-end text-center">
              <div className="mx-auto flex w-full max-w-10 overflow-hidden rounded-t-md" style={{ height }} aria-label={`${day.label}: ${totalHeight} appointments`}>
                {day.pending > 0 && <span className="flex-1 bg-status-pend-fg" />}
                {day.confirmed > 0 && <span className="flex-1 bg-status-conf-fg" />}
                {day.completed > 0 && <span className="flex-1 bg-status-booked-fg" />}
              </div>
              <span className={cn("mt-2 pb-2 text-xs font-medium text-muted-foreground tabular", day.key === todayKey && "text-primary")}>{day.label}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
