import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, CalendarPlus, CalendarX2, UserCheck, UserX } from "lucide-react";
import { cn } from "cn";
import { AppointmentCard } from "@/components/appointment-card";
import { EmptyState, PageHeader, Section, StatTile } from "@/components/page-parts";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { formatLongDate } from "@/lib/format";
import { listAppointments } from "@/lib/services/appointments";

export const metadata: Metadata = { title: "Clinic schedule - MediLink" };

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function ReceptionHome() {
  const user = await requireRole("reception");
  const today = await listAppointments(user, { range: "today" });

  return (
    <div className="space-y-8">
      <PageHeader
        title="Clinic schedule"
        description={<span className="tabular">{formatLongDate(new Date())}</span>}
        actions={
          <Link href="/reception/book" className={cn(buttonVariants(), "w-full sm:w-auto")}>
            <CalendarPlus className="size-5" aria-hidden />
            Book appointment
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatTile label="Appointments" value={today.length} icon={CalendarDays} />
        <StatTile label="Arrived" value={today.filter((a) => a.status === "arrived").length} icon={UserCheck} />
        <StatTile label="No-shows" value={today.filter((a) => a.status === "no_show").length} icon={UserX} />
      </div>

      <Section title="Today">
        {today.length ? (
          <ul className="space-y-3">
            {today.map((a) => (
              <li key={a.id}>
                <AppointmentCard appointment={a} perspective="staff" showDate={false} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={CalendarX2} title="No appointments booked for today." />
        )}
      </Section>
    </div>
  );
}
