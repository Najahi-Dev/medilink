import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CalendarClock, CalendarDays, CircleAlert, IdCard, ShieldCheck, Stethoscope } from "lucide-react";
import { VisitStatusBadge, type VisitStatus } from "@/components/appointments/visit-status-badge";
import { DoctorStatusAction, EditDoctorButton } from "@/components/clinic/staff/doctor-actions";
import { StaffSecurityActions } from "@/components/clinic/staff/security-actions";
import { AccountStateBadge } from "@/components/clinic/staff/staff-badges";
import type { DoctorDetailResponse } from "@/components/clinic/staff/types";
import { EmptyState, PageHeader, StatTile } from "@/components/page-parts";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { formatClockTime, formatCount, formatDateTime, formatDayOfWeek } from "@/lib/format";
import { formatDuration } from "@/lib/format-duration";

export const metadata: Metadata = { title: "Doctor - MediLink" };

// One doctor (C4): profile, services, weekly schedule and time off, next appointments, and the
// account actions (edit, reset password, sign out, deactivate / reactivate). GET /clinic/doctors/:id.

const WEEK = [1, 2, 3, 4, 5, 6, 0];

function Panel({ id, icon: Icon, title, action, children }: { id: string; icon: typeof IdCard; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={id} className="flex items-center gap-2 text-lg font-semibold tracking-[-0.01em]">
          <Icon className="size-5 text-brand" aria-hidden />
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5 py-2.5 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function DoctorPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("clinic_admin");
  const { id } = await params;
  const result = /^[a-f0-9]{24}$/i.test(id) ? await apiGet<DoctorDetailResponse>(`clinic/doctors/${id}`) : null;

  const back = (
    <Link href="/admin/doctors" className="inline-flex h-12 items-center gap-1.5 rounded-lg text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring pointer-fine:h-9">
      <ArrowLeft className="size-4" aria-hidden />
      All doctors
    </Link>
  );

  if (!result?.ok) {
    return (
      <div className="space-y-6">
        {back}
        <PageHeader title="Doctor" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t find this doctor</AlertTitle>
          <AlertDescription>{result?.body.message || "They may work at another clinic. Go back to the list and try again."}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const { doctor: d, schedule, upcoming, specializations, services } = result.body.data;
  const byDay = new Map<number, { startTime: string; endTime: string }[]>();
  for (const w of schedule.weekly) byDay.set(w.dayOfWeek, [...(byDay.get(w.dayOfWeek) ?? []), w]);
  const inactive = d.state === "inactive";

  return (
    <div className="space-y-6">
      {back}
      <PageHeader
        title={d.name}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <AccountStateBadge state={d.state} />
            <span>{d.specializations.length ? d.specializations.map((s) => s.name).join(", ") : "No specialty set"}</span>
          </span>
        }
      />

      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="At a glance">
        <li>
          <StatTile label="Upcoming appointments" value={d.upcomingAppointments} icon={CalendarDays} />
        </li>
        <li>
          <StatTile label="Completed (30 days)" value={d.completed30d} icon={Stethoscope} />
        </li>
        <li>
          <StatTile label="Weekly sessions" value={schedule.weekly.length} icon={CalendarClock} hint={schedule.weekly.length ? undefined : "No schedule yet"} />
        </li>
        <li>
          <StatTile label="Signed in on" value={`${formatCount(d.activeSessions)} ${d.activeSessions === 1 ? "device" : "devices"}`} icon={ShieldCheck} hint={d.lastLoginAt ? `Last ${formatDateTime(d.lastLoginAt)}` : "Never signed in"} />
        </li>
      </ul>

      {!schedule.weekly.length && !inactive && (
        <Alert variant="warning">
          <CalendarClock aria-hidden />
          <AlertTitle>Patients can&apos;t book {d.name} yet</AlertTitle>
          <AlertDescription>They have no weekly hours. Set them on the Schedules page (coming in CA-5).</AlertDescription>
        </Alert>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <Panel id="profile" icon={IdCard} title="Profile">
            <dl className="divide-y">
              <Row label="Email">{d.email}</Row>
              <Row label="Phone">{d.mobile ? <span className="tabular">{d.mobile}</span> : "-"}</Row>
              <Row label="Qualifications">{d.qualifications ?? "-"}</Row>
              <Row label="SLMC registration">{d.registrationNumber ? <span className="font-mono">{d.registrationNumber}</span> : "-"}</Row>
              <Row label="Experience">{d.experienceYears != null ? `${formatCount(d.experienceYears)} ${d.experienceYears === 1 ? "year" : "years"}` : "-"}</Row>
              <Row label="Languages">{d.languages.length ? d.languages.join(", ") : "-"}</Row>
              <Row label="Visit types">
                <span className="flex flex-wrap gap-1">
                  {d.consultationTypes.map((t) =>
                    t === "online" ? (
                      <StatusBadge key={t} status="video">
                        Video
                      </StatusBadge>
                    ) : (
                      <span key={t} className="inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-[0.02em]">
                        In person
                      </span>
                    ),
                  )}
                </span>
              </Row>
              <Row label="Usual visit length">{formatDuration(d.consultationDurationMinutes)}</Row>
              <Row label="Services">
                {d.offersAllServices ? "Every service at the clinic" : d.services.map((s) => `${s.name}${s.isActive ? "" : " (inactive)"}`).join(", ")}
              </Row>
              {d.biography && <Row label="About">{d.biography}</Row>}
            </dl>
          </Panel>

          <Panel id="upcoming" icon={CalendarDays} title="Next appointments">
            {upcoming.length ? (
              <ul className="divide-y">
                {upcoming.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 first:pt-0 last:pb-0">
                    <span className="min-w-0">
                      <span className="block font-medium tabular">{formatDateTime(a.startsAt)}</span>
                      <span className="block text-sm break-words text-muted-foreground">
                        {a.patient?.name ?? "Patient"}
                        {a.service ? ` · ${a.service.name}` : ""}
                        {a.consultationType === "online" ? " · Video" : ""}
                      </span>
                    </span>
                    <VisitStatusBadge status={a.status as VisitStatus} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={CalendarDays} title="No upcoming appointments." />
            )}
          </Panel>
        </div>

        <div className="min-w-0 space-y-6">
          <Panel id="account" icon={ShieldCheck} title="Account">
            <div className="grid gap-2">
              <EditDoctorButton doctor={d} specializations={specializations} services={services} />
              {!inactive && <StaffSecurityActions userId={d.userId} name={d.name} />}
              <DoctorStatusAction doctor={d} />
            </div>
          </Panel>

          <Panel id="schedule" icon={CalendarClock} title="Weekly hours">
            <dl className="divide-y">
              {WEEK.map((day) => (
                <div key={day} className="flex justify-between gap-4 py-2">
                  <dt className="text-sm">{formatDayOfWeek(day)}</dt>
                  <dd className="text-right text-sm tabular">
                    {byDay.get(day)?.map((w) => (
                      <span key={w.startTime} className="block">
                        {formatClockTime(w.startTime)} to {formatClockTime(w.endTime)}
                      </span>
                    )) ?? <span className="text-muted-foreground">Off</span>}
                  </dd>
                </div>
              ))}
            </dl>
            {schedule.timeOff.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold">Time off</h3>
                <ul className="space-y-1 text-sm">
                  {schedule.timeOff.map((t) => (
                    <li key={t.startAt} className="tabular">
                      {formatDateTime(t.startAt)} to {formatDateTime(t.endAt)}
                      {t.reason && <span className="text-muted-foreground"> · {t.reason}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
