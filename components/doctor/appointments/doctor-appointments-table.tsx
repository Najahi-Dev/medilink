"use client";

import Link from "next/link";
import { SearchX, Video } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "cn";
import { EmptyState } from "@/components/page-parts";
import { VisitStatusBadge } from "@/components/appointments/visit-status-badge";
import { formatDateTime, formatTime } from "@/lib/format";
import type { DoctorAppointmentRow } from "@/app/doctor/appointments/page";

export function DoctorAppointmentsTable({
  rows,
  loading,
  onConfirm,
  reset,
}: {
  rows: DoctorAppointmentRow[];
  loading: boolean;
  onConfirm: (row: DoctorAppointmentRow) => Promise<void>;
  reset: () => void;
}) {
  if (loading) {
    return <div className="h-64 animate-pulse rounded-xl border border-border bg-muted/40" role="status" aria-label="Loading appointments" />;
  }

  if (!rows.length) {
    return (
      <div className="rounded-xl border border-border bg-card">
        <EmptyState
          icon={SearchX}
          title="No appointments match."
          action={<Button type="button" variant="outline" onClick={reset}>Reset filters</Button>}
        />
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <ul className="divide-y divide-border md:hidden" aria-label="Appointments">
        {rows.map((row) => (
          <li key={row._id} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold tabular">{formatDateTime(row.startsAt)}</p>
                <p className="mt-1 font-medium break-words">{row.patientId?.name ?? "Unknown patient"}</p>
                {row.patientId?.patientId && <p className="font-mono text-xs text-muted-foreground">{row.patientId.patientId}</p>}
              </div>
              <VisitStatusBadge status={row.status} />
            </div>
            <p className="mt-2 text-sm text-muted-foreground break-words">{row.reason || "Consultation"}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {row.consultationType === "online" ? (
                <span className="inline-flex min-h-8 items-center gap-1 rounded-full border border-status-video-border bg-status-video-bg px-2.5 text-xs font-semibold text-status-video-fg"><Video className="size-3.5" aria-hidden />Online</span>
              ) : (
                <span className="inline-flex min-h-8 items-center rounded-full border border-border-strong bg-muted px-2.5 text-xs font-semibold">In-person</span>
              )}
              {row.status === "pending" && (
                <Button type="button" variant="secondary" size="sm" onClick={() => onConfirm(row).catch(() => toast.error("We couldn't confirm the appointment."))}>Confirm</Button>
              )}
              <Link
                href={["confirmed", "arrived", "in_progress", "completed"].includes(row.status)
                  ? `/doctor/appointments/${row._id}/consultation`
                  : `/doctor/appointments/${row._id}`}
                className={cn(buttonVariants({ variant: "outline", size: "sm" }), "ml-auto")}
              >
                Open
              </Link>
            </div>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Appointments</caption>
          <thead className="bg-surface-subtle text-muted-foreground">
            <tr>
              {["Date", "Time", "Patient", "Type", "Reason", "Status", "Actions"].map((header) => (
                <th key={header} scope="col" className="px-4 py-3 font-medium whitespace-nowrap">{header}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr key={row._id} className="hover:bg-surface-subtle/60">
                <td className="px-4 py-3 font-medium tabular whitespace-nowrap">{formatDateTime(row.startsAt).split(" · ")[0]}</td>
                <td className="px-4 py-3 font-semibold tabular whitespace-nowrap">{formatTime(row.startsAt)}</td>
                <td className="px-4 py-3">
                  <p className="font-medium break-words">{row.patientId?.name ?? "Unknown patient"}</p>
                  {row.patientId?.patientId && <p className="font-mono text-xs text-muted-foreground">{row.patientId.patientId}</p>}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  {row.consultationType === "online" ? (
                    <span className="inline-flex items-center gap-1 text-sm text-status-video-fg"><Video className="size-4" aria-hidden />Online</span>
                  ) : "In-person"}
                </td>
                <td className="max-w-56 px-4 py-3">
                  <p className="truncate">{row.reason || "Consultation"}</p>
                  {row.serviceId?.name && <p className="truncate text-xs text-muted-foreground">{row.serviceId.name}</p>}
                </td>
                <td className="px-4 py-3"><VisitStatusBadge status={row.status} /></td>
                <td className="px-2 py-2 text-right whitespace-nowrap">
                  {row.status === "pending" && (
                    <Button type="button" variant="secondary" size="sm" onClick={() => onConfirm(row).catch(() => toast.error("We couldn't confirm the appointment."))}>Confirm</Button>
                  )}
                  <Link
                    href={["confirmed", "arrived", "in_progress", "completed"].includes(row.status)
                      ? `/doctor/appointments/${row._id}/consultation`
                      : `/doctor/appointments/${row._id}`}
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }), row.status === "pending" ? "ml-2" : "")}
                  >
                    Open
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}