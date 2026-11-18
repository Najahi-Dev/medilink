import type { Metadata } from "next";
import Link from "next/link";
import { Bell, CalendarPlus, CalendarX2, LifeBuoy, MessagesSquare } from "lucide-react";
import { cn } from "cn";
import { AppointmentCard } from "@/components/appointment-card";
import { EmptyState, PageHeader, Section } from "@/components/page-parts";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { listAppointments } from "@/lib/services/appointments";
import { listNotifications } from "@/lib/services/dashboard";

export const metadata: Metadata = { title: "Home - MediLink" };

const QUICK_ACTIONS = [
  { href: "/book", label: "Book appointment", icon: CalendarPlus, primary: true },
  { href: "/patient/support", label: "Get support", icon: LifeBuoy },
  { href: "/patient/chat", label: "Chat with the clinic", icon: MessagesSquare },
];

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function PatientHome() {
  const user = await requireRole("patient");
  const [upcoming, unread] = await Promise.all([
    listAppointments(user, { range: "upcoming" }),
    listNotifications(user, { unreadOnly: true }),
  ]);

  return (
    <div className="space-y-8">
      <PageHeader title={`Hello, ${user.name.split(" ")[0]}`} description="Here's what's coming up for you." />

      <ul className="grid gap-2 sm:grid-cols-3">
        {QUICK_ACTIONS.map(({ href, label, icon: Icon, primary }) => (
          <li key={href}>
            <Link
              href={href}
              className={cn(buttonVariants({ variant: primary ? "default" : "outline", size: "lg" }), "w-full justify-start")}
            >
              <Icon className="size-5" aria-hidden />
              {label}
            </Link>
          </li>
        ))}
      </ul>

      <Section
        title="Upcoming appointments"
        action={
          <Link href="/patient/appointments" className={buttonVariants({ variant: "link" })}>
            View all
          </Link>
        }
      >
        {upcoming.length ? (
          <ul className="space-y-3">
            {upcoming.slice(0, 3).map((a) => (
              <li key={a.id}>
                <AppointmentCard appointment={a} perspective="patient" />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={CalendarX2}
            title="You have no upcoming appointments."
            action={
              <Link href="/book" className={buttonVariants({ variant: "outline" })}>
                Find a time
              </Link>
            }
          />
        )}
      </Section>

      {unread.length > 0 && (
        <Section title="Notifications">
          <ul className="divide-y rounded-xl border bg-card">
            {unread.map((n) => (
              <li key={n.id} className="flex gap-3 p-4">
                <Bell className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
                <div className="min-w-0">
                  <p className="font-medium">{n.title}</p>
                  <p className="text-sm text-muted-foreground">{n.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
