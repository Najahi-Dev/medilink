import Link from "next/link";
import { Building2, ChevronRight, CircleCheck, Stethoscope, UserRound, Video } from "lucide-react";
import { cn } from "cn";
import { VisitStatusBadge } from "@/components/appointments/visit-status-badge";
import { formatMoneyIn } from "@/lib/format";
import { dayPartsIn, formatTimeIn } from "@/lib/format-zoned";
import { RelativeDay } from "./relative-day";
import type { PatientAppointment } from "./types";

// One of my appointments as a tappable card (PT-1, PT-5): a calendar-page date, the time (clinic
// time) with "Today / Tomorrow", the doctor, service, visit type and clinic, then status, fee or
// "Paid" and the booking reference. The whole card opens the appointment.

const ACTIVE = ["pending", "confirmed", "arrived", "in_progress"];

export function AppointmentTile({ a, extra }: { a: PatientAppointment; extra?: React.ReactNode }) {
  const tz = a.clinic?.timezone ?? "Asia/Colombo";
  const done = ["cancelled", "no_show"].includes(a.status);
  const active = ACTIVE.includes(a.status);
  const date = dayPartsIn(a.startsAt, tz);
  const price = a.service?.price ?? 0;
  const online = a.consultationType === "online";

  return (
    <Link
      href={`/patient/appointments/${a.id}`}
      className="group flex items-stretch gap-3 rounded-2xl border bg-card p-3 transition-colors hover:border-brand hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:gap-4 sm:p-4"
    >
      {/* Calendar page */}
      <span
        className={cn(
          "flex w-16 shrink-0 flex-col self-start overflow-hidden rounded-xl border text-center sm:w-[4.5rem]",
          done ? "border-border bg-surface-subtle text-muted-foreground" : "border-brand/30 bg-card",
        )}
      >
        <span className={cn("py-1 text-xs font-semibold tracking-[0.02em] uppercase", done ? "bg-muted" : "bg-primary text-primary-foreground")}>{date.month}</span>
        <span className="flex flex-col items-center justify-center py-1.5">
          <span className={cn("text-2xl leading-none font-bold tabular", !done && "text-foreground")}>{date.day}</span>
          <span className="mt-1 text-xs font-medium text-muted-foreground">{date.weekday}</span>
        </span>
      </span>

      <span className="min-w-0 flex-1 space-y-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={cn("text-lg leading-tight font-semibold tabular", done && "text-muted-foreground line-through")}>
            {formatTimeIn(a.startsAt, tz)}
            {a.endsAt && <span className="text-sm font-normal text-muted-foreground"> to {formatTimeIn(a.endsAt, tz)}</span>}
          </span>
          {active && <RelativeDay startsAt={a.startsAt} timeZone={tz} />}
        </span>

        <span className="flex min-w-0 items-center gap-1.5">
          <Stethoscope className="size-4 shrink-0 text-brand" aria-hidden />
          <span className="min-w-0 truncate font-medium">{a.doctor?.name ?? "Doctor"}</span>
        </span>

        <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-muted-foreground">
          {a.service && <span className="min-w-0 truncate">{a.service.name}</span>}
          <span className="inline-flex items-center gap-1">
            {online ? <Video className="size-4 text-brand" aria-hidden /> : <UserRound className="size-4 text-brand" aria-hidden />}
            {online ? "Video call" : "In person"}
          </span>
        </span>

        {a.clinic && !online && (
          <span className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
            <Building2 className="size-4 shrink-0" aria-hidden />
            <span className="min-w-0 truncate">{a.clinic.name}</span>
          </span>
        )}

        <span className="flex flex-wrap items-center gap-x-2 gap-y-1.5 pt-1.5">
          <VisitStatusBadge status={a.status} />
          {price > 0 &&
            (active || a.paid) &&
            (a.paid ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-status-conf-border bg-status-conf-bg px-2 py-0.5 text-xs font-semibold text-status-conf-fg">
                <CircleCheck className="size-3.5" aria-hidden />
                Paid
              </span>
            ) : (
              <span className="text-xs font-medium text-muted-foreground tabular">{formatMoneyIn(price, "LKR")}</span>
            ))}
          {extra}
          {a.reference && (
            <span className="ml-auto font-mono text-xs text-muted-foreground">
              <span className="sr-only">Booking reference </span>
              {a.reference}
            </span>
          )}
        </span>
      </span>

      <ChevronRight className="size-5 shrink-0 self-center text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground motion-reduce:transition-none" aria-hidden />
    </Link>
  );
}
