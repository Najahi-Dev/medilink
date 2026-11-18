import type { Metadata } from "next";
import { CalendarCheck, CalendarDays, CalendarX2, ClipboardList, MessageSquareWarning } from "lucide-react";
import { AppointmentCard } from "@/components/appointment-card";
import { EmptyState, PageHeader, Section, StatTile } from "@/components/page-parts";
import { requireRole } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/format";
import { listAppointments } from "@/lib/services/appointments";
import { getClinicName, listOpenTickets } from "@/lib/services/dashboard";

export const metadata: Metadata = { title: "Dashboard - MediLink" };

const TICKET_TYPE = { feedback: "Feedback", complaint: "Complaint", inquiry: "Inquiry" } as const;

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function AdminHome() {
  const user = await requireRole("clinic_admin");
  const [clinic, today, upcoming, cancelled, tickets] = await Promise.all([
    getClinicName(user.clinicId),
    listAppointments(user, { range: "today" }),
    listAppointments(user, { range: "upcoming" }),
    listAppointments(user, { status: ["cancelled", "no_show"] }),
    listOpenTickets(user),
  ]);

  return (
    <div className="space-y-8">
      <PageHeader title="Dashboard" description={clinic ?? undefined} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Today" value={today.length} icon={CalendarDays} />
        <StatTile label="Upcoming" value={upcoming.length} icon={CalendarCheck} />
        <StatTile label="Cancellations & no-shows" value={cancelled.length} icon={CalendarX2} />
        <StatTile label="Open complaints & inquiries" value={tickets.length} icon={ClipboardList} />
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Section title="Today's activity">
          {today.length ? (
            <ul className="space-y-3">
              {today.map((a) => (
                <li key={a.id}>
                  <AppointmentCard appointment={a} perspective="staff" showDate={false} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={CalendarX2} title="No appointments today." />
          )}
        </Section>

        <Section title="Pending tickets">
          {tickets.length ? (
            <ul className="divide-y rounded-xl border bg-card">
              {tickets.map((t) => (
                <li key={t.id} className="flex gap-3 p-4">
                  <MessageSquareWarning className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
                  <div className="min-w-0">
                    <p className="font-medium break-words">{t.subject}</p>
                    <p className="tabular text-sm text-muted-foreground">
                      {TICKET_TYPE[t.type]} · <span className="font-mono">{t.reference}</span> · {formatDateTime(t.createdAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={ClipboardList} title="No open tickets." />
          )}
        </Section>
      </div>
    </div>
  );
}
