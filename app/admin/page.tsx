import type { Metadata } from "next";
import { CalendarCheck, CalendarClock, CalendarDays, CalendarX2, CircleAlert, ClipboardList, MessageSquareWarning, UserCheck } from "lucide-react";
import { DataTable } from "@/components/admin/data-table";
import { VisitStatusBadge, type VisitStatus } from "@/components/appointments/visit-status-badge";
import { ClinicCharts, type ClinicOverview } from "@/components/clinic/dashboard/clinic-charts";
import { EmptyState, PageHeader, Section, StatTile } from "@/components/page-parts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { formatCount, formatDateTime, formatDayKey, formatTime } from "@/lib/format";

export const metadata: Metadata = { title: "Dashboard - MediLink" };

// Clinic admin dashboard (C3): today at the clinic (CA-0, GET /clinic/today), then this month and
// the charts (CA-9, GET /clinic/overview). Clinic time throughout.

type Today = {
  date: string;
  timezone: string;
  counts: { total: number; waiting: number; arrived: number; completed: number; cancelled: number; noShow: number };
  upcomingNext7Days: number;
  openTickets: number;
  appointments: {
    id: string;
    startsAt: string;
    status: VisitStatus;
    consultationType: "in_person" | "online";
    bookingReference: string | null;
    patient: { name: string; patientId: string | null } | null;
    doctor: { name: string } | null;
    service: { name: string } | null;
  }[];
  tickets: { id: string; subject: string; status: string; createdAt: string; createdBy: { name: string; role: string } | null }[];
};

const TICKET_STATUS: Record<string, string> = { open: "New", in_progress: "In progress", waiting: "Waiting for reply" };

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function AdminHome() {
  const user = await requireRole("clinic_admin");
  const [result, overview] = await Promise.all([apiGet<Today>("clinic/today"), apiGet<ClinicOverview>("clinic/overview")]);

  if (!result.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title="Dashboard" description={user.clinic?.name} />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load today&apos;s clinic activity</AlertTitle>
          <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const today = result.body.data;
  const c = today.counts;

  return (
    <div className="space-y-8">
      <PageHeader title="Dashboard" description={`${user.clinic?.name ?? "Your clinic"} · ${formatDayKey(today.date)} (clinic time)`} />

      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6" aria-label="Today at a glance">
        <li>
          <StatTile label="Appointments today" value={c.total} icon={CalendarDays} hint={`${formatCount(c.waiting)} still to come`} />
        </li>
        <li>
          <StatTile label="Arrived or with a doctor" value={c.arrived} icon={UserCheck} hint="Checked in, not finished" />
        </li>
        <li>
          <StatTile label="Completed today" value={c.completed} icon={CalendarCheck} hint={c.total ? `of ${formatCount(c.total)} booked` : "No bookings today"} />
        </li>
        <li>
          <StatTile label="Cancelled and no-shows" value={c.cancelled + c.noShow} icon={CalendarX2} hint={`${formatCount(c.cancelled)} cancelled · ${formatCount(c.noShow)} no-show`} />
        </li>
        <li>
          <StatTile label="Next 7 days" value={today.upcomingNext7Days} icon={CalendarClock} hint="Booked, not counting today" />
        </li>
        <li>
          <StatTile label="Open complaints and inquiries" value={today.openTickets} icon={ClipboardList} hint={today.openTickets ? "Waiting for the clinic" : "All answered"} />
        </li>
      </ul>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Section title="Today's appointments">
          <DataTable
            caption="Today's appointments"
            rows={today.appointments}
            rowKey={(a) => a.id}
            columns={[
              {
                key: "time",
                header: "Time",
                hideOnMobile: true,
                cell: (a) => <span className="font-semibold tabular whitespace-nowrap">{formatTime(a.startsAt)}</span>,
              },
              {
                key: "patient",
                header: "Patient",
                primary: true,
                cell: (a) => (
                  <span className="block min-w-0">
                    <span className="block font-semibold break-words">{a.patient?.name ?? "Unknown patient"}</span>
                    <span className="block text-sm font-normal text-muted-foreground">
                      <span className="tabular md:hidden">{formatTime(a.startsAt)} · </span>
                      {a.patient?.patientId && <span className="font-mono text-xs">{a.patient.patientId}</span>}
                    </span>
                  </span>
                ),
              },
              { key: "doctor", header: "Doctor", cell: (a) => a.doctor?.name ?? "-" },
              {
                key: "service",
                header: "Service",
                cell: (a) => (
                  <span>
                    {a.service?.name ?? "Consultation"}
                    {a.consultationType === "online" && <span className="block text-xs text-muted-foreground">Video visit</span>}
                  </span>
                ),
              },
              { key: "status", header: "Status", cell: (a) => <VisitStatusBadge status={a.status} /> },
            ]}
            empty={<EmptyState icon={CalendarX2} title="No appointments booked for today." />}
          />
        </Section>

        <Section title="Open complaints and inquiries">
          {today.tickets.length ? (
            <ul className="divide-y rounded-xl border bg-card">
              {today.tickets.map((t) => (
                <li key={t.id} className="flex gap-3 p-4">
                  <MessageSquareWarning className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
                  <div className="min-w-0">
                    <p className="font-medium break-words">{t.subject}</p>
                    <p className="text-sm text-muted-foreground">
                      {t.createdBy?.name ?? "Someone"} · {TICKET_STATUS[t.status] ?? t.status}
                    </p>
                    <p className="text-sm text-muted-foreground tabular">{formatDateTime(t.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={ClipboardList} title="No open complaints or inquiries." />
          )}
        </Section>
      </div>

      {overview.ok ? (
        <ClinicCharts data={overview.body.data} />
      ) : (
        <Alert variant="error">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load the charts</AlertTitle>
          <AlertDescription>{overview.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
