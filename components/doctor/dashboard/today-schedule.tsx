"use client";

import Link from "next/link";
import { CalendarOff } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { EmptyState } from "@/components/page-parts";
import { VisitStatusBadge } from "@/components/appointments/visit-status-badge";
import { StatusBadge } from "@/components/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatTime } from "@/lib/format";
import type { DashboardAppointment } from "@/app/doctor/page";

export function TodaySchedule({ appointments }: { appointments: DashboardAppointment[] }) {
  const sorted = [...appointments].sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  const confirm = async (appointment: DashboardAppointment) => {
    try {
      await apiFetch(`/api/v1/appointments/${appointment._id}/status`, {
        method: "POST",
        json: { status: "confirmed" },
      });
      window.location.reload();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "We couldn't confirm the appointment.");
    }
  };

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm" aria-labelledby="today-title">
      <div className="flex items-center justify-between border-b border-border px-4 py-4 sm:px-5">
        <div>
          <h2 id="today-title" className="text-base font-semibold">Today&apos;s schedule</h2>
          <p className="text-sm text-muted-foreground">Today&apos;s patient appointments</p>
        </div>
        <Link href="/doctor/appointments?view=calendar" className={cn(buttonVariants({ variant: "link", size: "sm" }))}>
          Day view
        </Link>
      </div>

      {!sorted.length ? (
        <EmptyState icon={CalendarOff} title="No appointments today." />
      ) : (
        <ol className="px-3 py-3 sm:px-5">
          {sorted.map((appointment) => {
            const cancelled = ["cancelled", "no_show"].includes(appointment.status);
            return (
              <li key={appointment._id} className="flex gap-3">
                <div className="w-14 shrink-0 pt-3 text-right">
                  <p className={cn("text-sm font-semibold tabular", cancelled && "text-muted-foreground line-through")}>
                    {formatTime(appointment.startsAt)}
                  </p>
                  {appointment.endsAt && <p className="text-xs text-muted-foreground tabular">{formatTime(appointment.endsAt)}</p>}
                </div>
                <div className="relative flex w-3 shrink-0 justify-center" aria-hidden>
                  <span className="absolute inset-y-0 w-px bg-border" />
                  <span className={cn(
                    "relative mt-4 size-3 rounded-full ring-4 ring-card",
                    cancelled ? "bg-status-canc-fg" : "bg-brand",
                  )} />
                </div>
                <div className={cn(
                  "my-1.5 flex min-w-0 flex-1 flex-col gap-3 rounded-lg border px-4 py-3 sm:flex-row sm:items-center",
                  cancelled ? "border-border bg-muted/40" : "border-border",
                )}>
                  <div className="min-w-0 flex-1">
                    <p className={cn("truncate text-sm font-semibold", cancelled && "line-through")}>
                      {appointment.patientId?.name ?? "Unknown patient"}
                    </p>
                    <p className="truncate text-sm text-muted-foreground">
                      {appointment.reason || "Consultation"} · {appointment.serviceId?.name || "Consultation"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {appointment.consultationType === "online"
                      ? <StatusBadge status="video">Video</StatusBadge>
                      : <StatusBadge status="confirmed">In person</StatusBadge>}
                    <VisitStatusBadge status={appointment.status as Parameters<typeof VisitStatusBadge>[0]["status"]} />
                    {appointment.status === "pending" && (
                      <Button type="button" variant="secondary" size="sm" onClick={() => void confirm(appointment)}>
                        Confirm
                      </Button>
                    )}
                    <Link
                      href={["confirmed", "arrived", "in_progress", "completed"].includes(appointment.status)
                        ? `/doctor/appointments/${appointment._id}/consultation`
                        : `/doctor/appointments/${appointment._id}`}
                      className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                      aria-label={`Open appointment with ${appointment.patientId?.name ?? "patient"} at ${formatTime(appointment.startsAt)}`}
                    >
                      Open
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
