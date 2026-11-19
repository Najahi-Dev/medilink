import Link from "next/link";
import { CalendarClock, CalendarOff, CalendarPlus, CalendarX2, CheckCheck, CircleAlert, Clock, Stethoscope, UserCheck, UserX, Users } from "lucide-react";
import { cn } from "cn";
import { VisitStatusBadge } from "@/components/appointments/visit-status-badge";
import { AppointmentDetails } from "@/components/clinic/appointments/appointment-details";
import { SOURCE_LABEL } from "@/components/clinic/appointments/types";
import { EmptyState, PageHeader, StatTile } from "@/components/page-parts";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { formatClockTime, formatCount, formatDayKeyLong } from "@/lib/format";
import { formatDateTimeIn, formatTimeIn } from "@/lib/format-zoned";
import { param, type SearchParams } from "@/lib/url-state";
import { ScanLookup } from "@/components/scan/scan-lookup";
import { AutoRefresh, CheckInButton, DaySwitcher } from "./board-controls";
import type { Board, BoardAppointment, BoardDoctor } from "./types";

// Reception day board (RC-1): one clinic-local day, each doctor's sessions, time off and
// appointments, with one-tap check-in for today and the detail panel (payment, slip, reschedule,
// cancel). Counts at the top. GET /clinic/board?date=YYYY-MM-DD.

const PATH = "/reception";

export async function DayBoard({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole("reception");
  const params = await searchParams;
  const date = param(params, "date");
  const result = await apiGet<Board>(`clinic/board${date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? `?date=${date}` : ""}`);

  if (!result.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title="Today" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load the day</AlertTitle>
          <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const b = result.body.data;
  const isToday = b.date === b.today;
  const c = b.counts;
  const working = b.doctors.filter((d) => d.sessions.length || d.appointments.length);
  const off = b.doctors.filter((d) => !d.sessions.length && !d.appointments.length);

  return (
    <div className="space-y-6">
      {isToday && <AutoRefresh />}
      <PageHeader
        title={isToday ? "Today" : "Clinic day"}
        description={
          <span className="tabular">
            {formatDayKeyLong(b.date)}
            {b.clinic.hours && !b.clinic.closed && ` · Open ${formatClockTime(b.clinic.hours.open)} to ${formatClockTime(b.clinic.hours.close)}`}
          </span>
        }
        actions={
          <Link href="/reception/book" className={cn(buttonVariants(), "w-full sm:w-auto")}>
            <CalendarPlus aria-hidden />
            Book appointment
          </Link>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-end">
        <DaySwitcher date={b.date} today={b.today} path={PATH} />
        {isToday && (
          <div className="lg:max-w-xl lg:justify-self-end">
            <ScanLookup base="/reception" compact />
          </div>
        )}
      </div>

      {b.clinic.closed ? (
        <Alert variant="warning">
          <CalendarOff aria-hidden />
          <AlertTitle>The clinic is closed on this day</AlertTitle>
          <AlertDescription>{b.clinic.closureReason ?? "It's marked as a holiday in the clinic's hours."}</AlertDescription>
        </Alert>
      ) : (
        !b.clinic.hours && (
          <Alert variant="info">
            <CalendarOff aria-hidden />
            <AlertTitle>No opening hours on this weekday</AlertTitle>
            <AlertDescription>Bookings made earlier still show below.</AlertDescription>
          </Alert>
        )
      )}

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6" aria-label="Day totals">
        <li><StatTile label="Booked" value={formatCount(c.booked)} icon={CalendarClock} /></li>
        <li><StatTile label="Still to come" value={formatCount(c.waiting)} icon={Clock} /></li>
        <li><StatTile label="Waiting room" value={formatCount(c.arrived)} icon={UserCheck} hint="Checked in" /></li>
        <li><StatTile label="With the doctor" value={formatCount(c.withDoctor)} icon={Stethoscope} /></li>
        <li><StatTile label="Completed" value={formatCount(c.completed)} icon={CheckCheck} /></li>
        <li><StatTile label="No-shows" value={formatCount(c.noShow)} icon={UserX} hint={c.cancelled ? `${formatCount(c.cancelled)} cancelled` : undefined} /></li>
      </ul>

      {working.length || b.unassigned.length ? (
        <div className="grid items-start gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {working.map((d) => (
            <DoctorColumn key={d.id} doctor={d} board={b} isToday={isToday} />
          ))}
          {b.unassigned.length > 0 && <DoctorColumn doctor={{ id: "none", name: "Doctor no longer active", sessions: [], timeOff: [], appointments: b.unassigned }} board={b} isToday={isToday} />}
        </div>
      ) : (
        <EmptyState icon={CalendarX2} title="No doctor sessions or bookings on this day." />
      )}

      {off.length > 0 && (
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <Users className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>Not working this day: {off.map((d) => d.name).join(", ")}.</span>
        </p>
      )}
    </div>
  );
}

function DoctorColumn({ doctor, board, isToday }: { doctor: BoardDoctor; board: Board; isToday: boolean }) {
  const tz = board.timezone;
  const active = doctor.appointments.filter((a) => !["cancelled", "no_show"].includes(a.status));
  const headingId = `doc-${doctor.id}`;
  return (
    <section aria-labelledby={headingId} className="min-w-0 rounded-2xl border bg-card">
      <header className="space-y-1 border-b px-4 py-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id={headingId} className="min-w-0 truncate text-lg font-semibold tracking-[-0.01em]">
            {doctor.name}
          </h2>
          <span className="shrink-0 text-sm text-muted-foreground tabular">
            {formatCount(active.length)} {active.length === 1 ? "booking" : "bookings"}
          </span>
        </div>
        {doctor.sessions.length > 0 && (
          <p className="text-sm text-muted-foreground tabular">
            {doctor.sessions.map((s) => `${formatClockTime(s.startTime)} to ${formatClockTime(s.endTime)}`).join(", ")}
          </p>
        )}
        {doctor.timeOff.map((t, i) => (
          <p key={i} className="flex items-start gap-1.5 text-sm text-status-pend-fg">
            <CalendarOff className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span className="tabular">
              {t.type === "leave" ? "On leave" : "Not available"} {formatDateTimeIn(t.startAt, tz)} to {formatDateTimeIn(t.endAt, tz)}
              {t.reason && ` · ${t.reason}`}
            </span>
          </p>
        ))}
      </header>
      {doctor.appointments.length ? (
        <ol className="divide-y">
          {doctor.appointments.map((a) => (
            <BoardRow key={a.id} a={a} board={board} isToday={isToday} />
          ))}
        </ol>
      ) : (
        <p className="px-4 py-6 text-sm text-muted-foreground">No bookings yet.</p>
      )}
    </section>
  );
}

function BoardRow({ a, board, isToday }: { a: BoardAppointment; board: Board; isToday: boolean }) {
  const done = ["cancelled", "no_show"].includes(a.status);
  const name = a.patient?.name ?? "Unknown patient";
  return (
    <li className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3", done && "bg-surface-subtle")}>
      <span className={cn("w-[4.75rem] shrink-0 font-semibold whitespace-nowrap tabular", done && "text-muted-foreground line-through")}>{formatTimeIn(a.startsAt, board.timezone)}</span>
      <span className="min-w-0 flex-1 basis-40">
        <span className="block font-medium break-words">{name}</span>
        <span className="block text-sm text-muted-foreground">
          {a.patient?.patientId && <span className="font-mono text-xs">{a.patient.patientId} · </span>}
          {a.service?.name ?? "Consultation"}
          {a.bookingSource !== "online" && ` · ${SOURCE_LABEL[a.bookingSource]}`}
        </span>
        <span className="mt-1 flex flex-wrap gap-1.5">
          <VisitStatusBadge status={a.status} />
          {a.consultationType === "online" && <StatusBadge status="video">Video</StatusBadge>}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1">
        {isToday && ["pending", "confirmed"].includes(a.status) && <CheckInButton id={a.id} name={name} />}
        <AppointmentDetails row={{ id: a.id, startsAt: a.startsAt, patient: a.patient }} timezone={board.timezone} today={board.today} desk />
      </span>
    </li>
  );
}
