import type { Metadata } from "next";
import { Bell, CalendarCheck, CalendarDays, CalendarX2, UserCheck } from "lucide-react";
import { AppointmentCard } from "@/components/appointment-card";
import { EmptyState, PageHeader, Section, StatTile } from "@/components/page-parts";
import { requireRole } from "@/lib/auth/session";
import { formatLongDate } from "@/lib/format";
import { listAppointments } from "@/lib/services/appointments";
import { listNotifications } from "@/lib/services/dashboard";

export const metadata: Metadata = { title: "Today - MediLink" };

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function DoctorHome() {
  const user = await requireRole("doctor");
  const [today, upcoming, changes] = await Promise.all([
    listAppointments(user, { range: "today" }),
    listAppointments(user, { range: "upcoming" }),
    listNotifications(user, { unreadOnly: true }),
  ]);
  const active = today.filter((a) => a.status !== "cancelled" && a.status !== "no_show");

  return (
    <div className="space-y-8">
      <PageHeader title="Today" description={<span className="tabular">{formatLongDate(new Date())}</span>} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatTile label="Today" value={active.length} icon={CalendarDays} />
        <StatTile label="Checked in" value={today.filter((a) => a.status === "arrived").length} icon={UserCheck} />
        <StatTile label="Upcoming" value={upcoming.length} icon={CalendarCheck} />
      </div>

      <Section title="Today's appointments">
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

      <Section title="New bookings and changes">
        {changes.length ? (
          <ul className="divide-y rounded-xl border bg-card">
            {changes.map((n) => (
              <li key={n.id} className="flex gap-3 p-4">
                <Bell className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
                <div className="min-w-0">
                  <p className="font-medium">{n.title}</p>
                  <p className="text-sm text-muted-foreground">{n.body}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={Bell} title="No new bookings or changes." />
        )}
      </Section>
    </div>
  );
}
