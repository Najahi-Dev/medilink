import type { Metadata } from "next";
import Link from "next/link";
import { CalendarOff, ChevronLeft, ChevronRight, CircleAlert, Stethoscope, TriangleAlert } from "lucide-react";
import { cn } from "cn";
import { AddTimeOffButton, RemoveTimeOffButton } from "@/components/clinic/schedule/time-off";
import { CONFLICT_LABEL, type DoctorWeek, type ScheduleDay, type WeekResponse } from "@/components/clinic/schedule/types";
import { WeeklyHoursButton } from "@/components/clinic/schedule/weekly-hours-editor";
import { EmptyState, PageHeader } from "@/components/page-parts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { formatClockTime, formatCount, formatDayKey } from "@/lib/format";
import { formatDayIn, formatTimeIn } from "@/lib/format-zoned";
import { param, type SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Schedules - MediLink" };

// Doctor schedules (C9): one week for every doctor, in clinic time. Each doctor's weekly hours
// repeat every week (edit with "Weekly hours"); time off covers single dates. Conflicts (a booking
// outside hours, during time off or on a closed day; a session outside clinic hours) are flagged.
// Data: GET /clinic/schedules?week=YYYY-MM-DD (any day of the week).

const dayLabel = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" });
const short = (key: string) => dayLabel.format(new Date(`${key}T00:00:00Z`));

function TimeOffChip({ t, timezone, doctor }: { t: DoctorWeek["days"][number]["timeOff"][number]; timezone: string; doctor: string }) {
  const when = t.allDay ? "All day" : `${formatTimeIn(t.startAt, timezone)} to ${formatTimeIn(t.endAt, timezone)}`;
  const label = `${doctor}, ${t.type === "leave" ? "leave" : "blocked"} ${formatDayIn(t.startAt, timezone)} to ${formatDayIn(t.endAt, timezone)}`;
  return (
    <span className="block rounded-lg border border-dashed border-status-pend-border bg-status-pend-bg py-1 pr-0.5 pl-2 text-xs font-semibold text-status-pend-fg">
      <span className="flex items-center gap-1">
        <CalendarOff className="size-3.5 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1">{t.type === "leave" ? "Leave" : "Blocked"}</span>
        <RemoveTimeOffButton id={t.id} label={label} />
      </span>
      <span className="block pr-1.5 tabular">{when}</span>
      {t.reason && <span className="block pr-1.5 font-normal break-words">{t.reason}</span>}
    </span>
  );
}

function DayCell({ doctor, day, cell, timezone }: { doctor: DoctorWeek; day: ScheduleDay; cell: DoctorWeek["days"][number]; timezone: string }) {
  const closed = Boolean(day.closure || !day.clinicHours);
  return (
    <div className="space-y-1.5">
      {cell.sessions.map((s) => (
        <span
          key={s.startTime}
          className={cn(
            "block rounded-lg px-2 py-1 text-xs font-semibold tabular",
            s.outsideClinicHours && !closed ? "border border-dashed border-status-pend-border bg-status-pend-bg text-status-pend-fg" : "bg-brand-soft text-primary",
            closed && "line-through opacity-60",
          )}
        >
          {formatClockTime(s.startTime)} to {formatClockTime(s.endTime)}
          {s.outsideClinicHours && !closed && <span className="block font-normal">Outside clinic hours</span>}
        </span>
      ))}
      {cell.timeOff.map((t) => (
        <TimeOffChip key={t.id} t={t} timezone={timezone} doctor={doctor.name} />
      ))}
      {cell.booked > 0 && (
        <span className="block text-xs text-muted-foreground tabular">
          {formatCount(cell.booked)} booked
        </span>
      )}
      {cell.conflicts.map((c) => (
        <span key={c.appointmentId} className="flex items-start gap-1 text-xs font-medium text-status-pend-fg">
          <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
          <span>
            {CONFLICT_LABEL[c.type]}: {c.patient} at <span className="tabular">{formatTimeIn(c.startsAt, timezone)}</span>
          </span>
        </span>
      ))}
      {!cell.sessions.length && !cell.timeOff.length && !cell.booked && <span className="block text-xs text-muted-foreground">{closed ? "" : "Off"}</span>}
    </div>
  );
}

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function SchedulesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole("clinic_admin");
  const params = await searchParams;
  const week = param(params, "week");
  const result = await apiGet<WeekResponse>(`clinic/schedules${week && /^\d{4}-\d{2}-\d{2}$/.test(week) ? `?week=${week}` : ""}`);

  if (!result.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title="Schedules" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load the schedules</AlertTitle>
          <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const data = result.body.data;
  const { timezone, days } = data;
  const conflicts = data.doctors.reduce((sum, d) => sum + d.conflictCount, 0);
  const isThisWeek = data.today >= data.week.start && data.today <= data.week.end;
  const navLink = cn(buttonVariants({ variant: "outline", size: "icon" }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Schedules"
        description="Each doctor's weekly hours repeat every week. Add time off for leave or blocked time. Clinic time."
        actions={<AddTimeOffButton doctors={data.doctors.map((d) => ({ id: d.id, name: d.name }))} today={data.today} />}
      />

      <nav aria-label="Week" className="flex flex-wrap items-center gap-2">
        <Link href={`/admin/schedules?week=${data.week.previous}`} className={navLink} aria-label="Previous week">
          <ChevronLeft aria-hidden />
        </Link>
        <p className="min-w-0 px-1 font-semibold tabular" aria-live="polite">
          {formatDayKey(data.week.start)} to {formatDayKey(data.week.end)}
        </p>
        <Link href={`/admin/schedules?week=${data.week.next}`} className={navLink} aria-label="Next week">
          <ChevronRight aria-hidden />
        </Link>
        {!isThisWeek && (
          <Link href="/admin/schedules" className={buttonVariants({ variant: "ghost" })}>
            This week
          </Link>
        )}
      </nav>

      {conflicts > 0 && (
        <Alert variant="warning">
          <TriangleAlert aria-hidden />
          <AlertTitle>
            {formatCount(conflicts)} {conflicts === 1 ? "thing needs" : "things need"} checking this week
          </AlertTitle>
          <AlertDescription>Bookings outside a doctor&apos;s hours, during time off or on a closed day, and sessions outside clinic hours, are marked below.</AlertDescription>
        </Alert>
      )}

      {!data.doctors.length ? (
        <EmptyState
          icon={Stethoscope}
          title="No active doctors yet. Add a doctor first, then set their weekly hours here."
          action={
            <Link href="/admin/doctors" className={buttonVariants()}>
              Go to Doctors
            </Link>
          }
        />
      ) : (
        <>
          {/* Tablets and up: a week grid with one row per doctor. */}
          <div className="relative hidden overflow-x-auto rounded-2xl border bg-card md:block">
            <table className="w-full min-w-[60rem] table-fixed border-collapse text-left">
              <caption className="sr-only">
                Doctor schedules, week of {formatDayKey(data.week.start)}
              </caption>
              <thead className="bg-surface-subtle">
                <tr>
                  <th scope="col" className="sticky left-0 z-10 w-48 bg-surface-subtle px-3 py-2 text-sm font-semibold">
                    Doctor
                  </th>
                  {days.map((day) => (
                    <th key={day.date} scope="col" className={cn("px-2 py-2 text-sm font-semibold", day.date === data.today && "text-primary")}>
                      <span className="block">{short(day.date)}</span>
                      <span className="block text-xs font-normal text-muted-foreground tabular">{formatDayKey(day.date).replace(/, \d{4}$/, "")}</span>
                      <span className="block text-xs font-normal text-muted-foreground">
                        {day.closure ? `Closed${day.closure.reason ? `: ${day.closure.reason}` : ""}` : day.clinicHours ? `${formatClockTime(day.clinicHours.open)} to ${formatClockTime(day.clinicHours.close)}` : "Clinic closed"}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.doctors.map((doctor) => (
                  <tr key={doctor.id} className="align-top">
                    <th scope="row" className="sticky left-0 z-10 bg-card px-3 py-3 text-left font-normal">
                      <span className="block font-semibold break-words">{doctor.name}</span>
                      <span className="block text-xs text-muted-foreground tabular">{formatCount(doctor.slotMinutes)} min slots</span>
                      {doctor.conflictCount > 0 && (
                        <span className="mt-1 flex items-center gap-1 text-xs font-semibold text-status-pend-fg">
                          <TriangleAlert className="size-3.5" aria-hidden />
                          {formatCount(doctor.conflictCount)} to check
                        </span>
                      )}
                      <span className="mt-2 block">
                        <WeeklyHoursButton doctor={doctor} clinicHours={data.clinicHours} />
                      </span>
                    </th>
                    {days.map((day, i) => (
                      <td key={day.date} className={cn("px-2 py-3", (day.closure || !day.clinicHours) && "bg-surface-subtle", day.isPast && "opacity-70")}>
                        <DayCell doctor={doctor} day={day} cell={doctor.days[i]} timezone={timezone} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phones: one card per doctor, days listed down the page. */}
          <ul className="space-y-4 md:hidden">
            {data.doctors.map((doctor) => (
              <li key={doctor.id} className="rounded-2xl border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="font-semibold break-words">{doctor.name}</h2>
                    <p className="text-xs text-muted-foreground tabular">{formatCount(doctor.slotMinutes)} min slots</p>
                    {doctor.conflictCount > 0 && (
                      <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-status-pend-fg">
                        <TriangleAlert className="size-3.5" aria-hidden />
                        {formatCount(doctor.conflictCount)} to check
                      </p>
                    )}
                  </div>
                  <WeeklyHoursButton doctor={doctor} clinicHours={data.clinicHours} />
                </div>
                <dl className="mt-3 divide-y">
                  {days.map((day, i) => (
                    <div key={day.date} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3 py-2">
                      <dt className={cn("text-sm", day.date === data.today && "font-semibold text-primary")}>
                        {short(day.date)} <span className="block text-xs text-muted-foreground tabular">{formatDayKey(day.date).replace(/, \d{4}$/, "")}</span>
                        {(day.closure || !day.clinicHours) && <span className="block text-xs text-muted-foreground">Clinic closed</span>}
                      </dt>
                      <dd>
                        <DayCell doctor={doctor} day={day} cell={doctor.days[i]} timezone={timezone} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
