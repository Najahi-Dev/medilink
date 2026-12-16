import type { Metadata } from "next";
import Link from "next/link";
import {
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CalendarX,
  Hourglass,
  Users,
} from "lucide-react";
import { ActivityFeed, type DoctorActivity } from "@/components/doctor/dashboard/activity-feed";
import { DoctorBioCard } from "@/components/doctor/dashboard/doctor-bio-card";
import { MiniCalendarCard } from "@/components/doctor/dashboard/mini-calendar-card";
import { TodaySchedule } from "@/components/doctor/dashboard/today-schedule";
import { WeeklyAppointmentsChart } from "@/components/doctor/dashboard/weekly-appointments-chart";
import { EmptyState, PageHeader, StatTile } from "@/components/page-parts";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { apiGet, type Paginated } from "@/lib/backend/api";
import { formatDayKeyLong, formatCount } from "@/lib/format";
import { cn } from "cn";

export const metadata: Metadata = { title: "Today - MediLink" };
export const instant = false;

export type DashboardAppointment = {
  _id: string;
  bookingReference: string | null;
  startsAt: string;
  endsAt: string | null;
  consultationType: "in_person" | "online";
  reason: string | null;
  status: "pending" | "confirmed" | "arrived" | "in_progress" | "completed" | "cancelled" | "no_show" | "rescheduled";
  patientId: { name: string; patientId: string | null } | null;
  serviceId: { name: string } | null;
};

const dateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export default async function DoctorHome() {
  const user = await requireRole("doctor");
  const [appointmentsResult, activityResult, meResult] = await Promise.all([
    apiGet<{ items: DashboardAppointment[]; pagination: Paginated<DashboardAppointment>["pagination"] }>(
      "appointments/doctor/mine?page=1&limit=100&sortBy=startsAt&sortOrder=asc",
    ),
    apiGet<Paginated<DoctorActivity>>("notifications?unread=true&limit=6&sortBy=createdAt&sortOrder=desc"),
    apiGet<{ doctor?: { biography: string | null } | null }>("auth/me"),
  ]);

  const appointments = appointmentsResult.ok ? appointmentsResult.body.data.items : [];
  const activity = activityResult.ok ? activityResult.body.data.items : [];
  const initialBio = meResult.ok ? (meResult.body.data.doctor?.biography ?? null) : null;
  const todayKey = dateKey(new Date());

  const startOfWeek = new Date();
  const mondayOffset = (startOfWeek.getDay() + 6) % 7;
  startOfWeek.setDate(startOfWeek.getDate() - mondayOffset);
  startOfWeek.setHours(0, 0, 0, 0);
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(endOfWeek.getDate() + 7);

  const today = appointments.filter((appointment) => appointment.startsAt.slice(0, 10) === todayKey);
  const todayActive = today.filter((appointment) => !["cancelled", "no_show"].includes(appointment.status));
  const upcomingWeek = appointments.filter((appointment) => {
    const startsAt = new Date(appointment.startsAt);
    return startsAt >= startOfWeek && startsAt < endOfWeek && ["pending", "confirmed", "arrived", "in_progress"].includes(appointment.status);
  }).length;
  const pending = appointments.filter((appointment) =>
    appointment.status === "pending" && appointment.startsAt.slice(0, 10) >= todayKey,
  ).length;
  const cancellations = appointments.filter((appointment) => {
    const startsAt = new Date(appointment.startsAt);
    return startsAt >= startOfWeek && startsAt < endOfWeek && ["cancelled", "no_show"].includes(appointment.status);
  }).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Good morning, ${user.name}`}
        description={<span className="tabular">{formatDayKeyLong(todayKey)} · {formatCount(todayActive.length)} paid patients today</span>}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/doctor/availability" className={cn(buttonVariants({ variant: "outline" }))}>
              <CalendarClock aria-hidden />
              Availability
            </Link>
            <Link href="/doctor/appointments" className={cn(buttonVariants({ variant: "default" }))}>
              <CalendarDays aria-hidden />
              All appointments
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatTile label="Today" value={todayActive.length} icon={Users} hint={`${formatCount(today.length)} booked appointments`} />
        <StatTile label="Upcoming this week" value={upcomingWeek} icon={CalendarDays} />
        <StatTile label="Pending confirmations" value={pending} icon={Hourglass} />
        <StatTile label="Cancellations this week" value={cancellations} icon={CalendarX} />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22.5rem]">
        <div className="min-w-0 space-y-6">
          {appointmentsResult.ok ? (
            <TodaySchedule appointments={appointments.filter((appointment) => appointment.startsAt.slice(0, 10) === todayKey)} />
          ) : (
            <EmptyState icon={CalendarCheck} title="Couldn't load today's appointments." />
          )}
          <WeeklyAppointmentsChart appointments={appointments} todayKey={todayKey} />
        </div>

        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-1">
          <DoctorBioCard initialBio={initialBio} />
          <MiniCalendarCard appointments={appointments} />
          {activity.length ? (
            <ActivityFeed items={activity} />
          ) : (
            <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
              <h2 className="text-base font-semibold">Recent activity</h2>
              <EmptyState icon={CalendarCheck} title="No new bookings or changes." />
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
