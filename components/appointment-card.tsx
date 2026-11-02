import { MapPin, Video } from "lucide-react";
import { cn } from "cn";
import { StatusBadge, type AppointmentStatus as BadgeStatus } from "@/components/status-badge";
import { formatShortDate, formatTime } from "@/lib/format";
import type { AppointmentView } from "@/lib/services/appointments";
import type { AppointmentStatus } from "@/lib/types";

// Domain status → badge style + label. Every badge pairs colour with an icon/border cue.
const STATUS_BADGE: Record<AppointmentStatus, { badge: BadgeStatus; label: string }> = {
  booked: { badge: "pending", label: "Awaiting confirmation" },
  confirmed: { badge: "confirmed", label: "Confirmed" },
  arrived: { badge: "confirmed", label: "Arrived" },
  completed: { badge: "completed", label: "Completed" },
  no_show: { badge: "cancelled", label: "No-show" },
  cancelled: { badge: "cancelled", label: "Cancelled" },
};

export function AppointmentStatusBadge({ status }: { status: AppointmentStatus }) {
  const { badge, label } = STATUS_BADGE[status];
  return <StatusBadge status={badge}>{label}</StatusBadge>;
}

/**
 * One appointment as a list row/card. `perspective` decides whose name leads:
 * patients see the doctor, staff see the patient.
 */
export function AppointmentCard({
  appointment: a,
  perspective,
  showDate = true,
}: {
  appointment: AppointmentView;
  perspective: "patient" | "staff";
  showDate?: boolean;
}) {
  const title = perspective === "patient" ? a.doctorName : a.patientName;
  const subtitle = perspective === "patient" ? a.specialization : a.doctorName;
  const inactive = a.status === "cancelled" || a.status === "no_show";

  return (
    <article className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:gap-5">
      <div className="flex shrink-0 items-baseline gap-2 sm:w-28 sm:flex-col sm:gap-0.5">
        <p className={cn("tabular text-lg font-semibold", inactive && "text-muted-foreground line-through")}>
          <time dateTime={a.startsAt}>{formatTime(a.startsAt)}</time>
        </p>
        {showDate && <p className="tabular text-sm text-muted-foreground">{formatShortDate(new Date(a.startsAt))}</p>}
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-base font-semibold">{title}</h3>
        <p className="truncate text-sm text-muted-foreground">{subtitle}</p>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
          {a.consultationType === "video" ? (
            <>
              <Video className="size-4 shrink-0 text-brand" aria-hidden /> Video visit
            </>
          ) : (
            <>
              <MapPin className="size-4 shrink-0 text-brand" aria-hidden />
              <span className="truncate">{a.clinicName}</span>
            </>
          )}
        </p>
      </div>
      <div className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end">
        <AppointmentStatusBadge status={a.status} />
        <span className="font-mono text-xs text-muted-foreground">{a.reference}</span>
      </div>
    </article>
  );
}
