import type { Metadata } from "next";
import Link from "next/link";
import { Bell, Building2, CalendarPlus, CalendarX2, ChevronRight, CircleAlert, LifeBuoy, MapPin, MessagesSquare, Star, Stethoscope, UserRound } from "lucide-react";
import { cn } from "cn";
import { VisitStatusBadge } from "@/components/appointments/visit-status-badge";
import { EmptyState, PageHeader, Section } from "@/components/page-parts";
import { AddToCalendar } from "@/components/patient/add-to-calendar";
import { AppointmentTile } from "@/components/patient/appointment-tile";
import { PayNowButton } from "@/components/patient/pay-now";
import { directionsUrl, type Home } from "@/components/patient/types";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { formatCount, formatDateTime } from "@/lib/format";
import { formatDayIn, formatTimeIn } from "@/lib/format-zoned";

export const metadata: Metadata = { title: "Home - MediLink" };

// Patient home (PT-1, P4): profile completion, the next appointment (directions, calendar), quick
// actions with counts, other upcoming visits, recent visits to review, unread notifications.
// GET /patient/home.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function PatientHome() {
  const user = await requireRole("patient");
  const result = await apiGet<Home>("patient/home");
  if (!result.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title={`Hello, ${user.name.split(" ")[0]}`} />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load your home page</AlertTitle>
          <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      </div>
    );
  }
  const h = result.body.data;
  const [next, ...later] = h.upcoming;
  const tz = next?.clinic?.timezone ?? "Asia/Colombo";

  const actions = [
    { href: "/patient/doctors", label: "Book an appointment", icon: CalendarPlus, primary: true, count: 0 },
    { href: "/patient/messages", label: "Messages", icon: MessagesSquare, count: h.counts.unreadMessages, countLabel: "unread" },
    { href: "/patient/support", label: "Support", icon: LifeBuoy, count: h.counts.openRequests, countLabel: "open" },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Hello, ${h.name.split(" ")[0]}`}
        description={
          h.patientId ? (
            <>
              Patient ID <span className="font-mono font-medium text-foreground">{h.patientId}</span>
            </>
          ) : undefined
        }
      />

      {h.completion.percent < 100 && (
        <section aria-labelledby="completion" className="rounded-2xl border bg-card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 id="completion" className="flex items-center gap-2 font-semibold">
                <UserRound className="size-5 shrink-0 text-brand" aria-hidden />
                <span>
                  Your profile is <span className="tabular">{h.completion.percent}%</span> complete
                </span>
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">Still to add: {h.completion.missing.join(", ").toLowerCase()}.</p>
            </div>
            <Link href="/patient/profile" className={buttonVariants({ variant: "outline" })}>
              Finish profile
            </Link>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={h.completion.percent} aria-labelledby="completion">
            <div className="h-full rounded-full bg-primary" style={{ width: `${h.completion.percent}%` }} />
          </div>
        </section>
      )}

      {next ? (
        <section aria-labelledby="next-visit" className="rounded-2xl border-2 border-primary bg-card p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="next-visit" className="text-sm font-medium text-muted-foreground">
                Your next appointment
              </h2>
              <p className="mt-1 text-2xl font-bold tracking-[-0.02em] tabular">{formatTimeIn(next.startsAt, tz)}</p>
              <p className="text-lg font-semibold tabular">{formatDayIn(next.startsAt, tz)}</p>
            </div>
            <span className="flex flex-wrap gap-1.5">
              <VisitStatusBadge status={next.status} />
              {next.consultationType === "online" && <StatusBadge status="video">Video</StatusBadge>}
              {(next.service?.price ?? 0) > 0 && (
                next.paid ? (
                  <StatusBadge status="confirmed">Paid</StatusBadge>
                ) : (
                  <StatusBadge status="pending">Unpaid</StatusBadge>
                )
              )}
            </span>
          </div>
          <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
            <div className="flex items-start gap-2">
              <dt>
                <Stethoscope className="mt-0.5 size-4 text-brand" aria-hidden />
                <span className="sr-only">Doctor</span>
              </dt>
              <dd>
                {next.doctor?.name}
                {next.service && <span className="text-muted-foreground"> · {next.service.name}</span>}
              </dd>
            </div>
            {next.clinic && (
              <div className="flex items-start gap-2">
                <dt>
                  <Building2 className="mt-0.5 size-4 text-brand" aria-hidden />
                  <span className="sr-only">Clinic</span>
                </dt>
                <dd className="min-w-0 break-words">
                  {next.clinic.name}
                  {next.clinic.address && <span className="block text-muted-foreground">{next.clinic.address}</span>}
                </dd>
              </div>
            )}
          </dl>
          {(next.service?.price ?? 0) > 0 && !next.paid && (
            <p className="mt-3 rounded-xl border border-dashed border-status-pend-border bg-status-pend-bg/40 px-3 py-2 text-sm text-status-pend-fg">
              Payment pending. Pay online with PayHere or at reception before seeing your doctor.
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {(next.service?.price ?? 0) > 0 && !next.paid && h.onlinePayments && (
              <PayNowButton appointmentId={next.id} amount={next.service!.price} />
            )}
            <Link href={`/patient/appointments/${next.id}`} className={buttonVariants({ variant: (next.service?.price ?? 0) > 0 && !next.paid && h.onlinePayments ? "outline" : "default" })}>
              View details
            </Link>
            {next.clinic && next.consultationType === "in_person" && (
              <a href={directionsUrl(next.clinic)} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline" })}>
                <MapPin aria-hidden />
                Directions
                <span className="sr-only"> (opens Google Maps)</span>
              </a>
            )}
            <AddToCalendar
              title={`${next.service?.name ?? "Appointment"} with ${next.doctor?.name ?? "your doctor"}`}
              startsAt={next.startsAt}
              endsAt={next.endsAt}
              location={next.consultationType === "online" ? "Video visit" : [next.clinic?.name, next.clinic?.address].filter(Boolean).join(", ")}
              details={`MediLink booking ${next.reference ?? ""}`.trim()}
              reference={next.reference ?? next.id}
            />
          </div>
        </section>
      ) : (
        <EmptyState
          icon={CalendarX2}
          title="You have no upcoming appointments."
          action={
            <Link href="/patient/doctors" className={buttonVariants()}>
              <CalendarPlus aria-hidden />
              Find a doctor
            </Link>
          }
        />
      )}

      <ul className="grid gap-2 sm:grid-cols-3" aria-label="Quick actions">
        {actions.map(({ href, label, icon: Icon, primary, count, countLabel }) => (
          <li key={href}>
            <Link href={href} className={cn(buttonVariants({ variant: primary ? "default" : "outline", size: "lg" }), "w-full justify-start")}>
              <Icon aria-hidden />
              <span className="flex-1 text-left">{label}</span>
              {count > 0 && (
                <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground tabular">
                  {formatCount(count)}
                  <span className="sr-only"> {countLabel}</span>
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>

      {later.length > 0 && (
        <Section
          title="Also coming up"
          action={
            <Link href="/patient/appointments" className={buttonVariants({ variant: "link" })}>
              All appointments
            </Link>
          }
        >
          <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {later.map((a) => (
              <li key={a.id}>
                <AppointmentTile a={a} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {h.recent.length > 0 && (
        <Section
          title="Recent visits"
          action={
            <Link href="/patient/appointments?view=past" className={buttonVariants({ variant: "link" })}>
              All past visits
            </Link>
          }
        >
          <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {h.recent.map((a) => (
              <li key={a.id}>
                <AppointmentTile
                  a={a}
                  extra={
                    a.status === "completed" && !a.reviewed ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-status-pend-border px-2 py-0.5 text-xs font-semibold text-status-pend-fg">
                        <Star className="size-3.5" aria-hidden />
                        Leave a review
                      </span>
                    ) : null
                  }
                />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {h.notifications.length > 0 && (
        <Section
          title="Notifications"
          action={
            <Link href="/patient/notifications" className={buttonVariants({ variant: "link" })}>
              See all
            </Link>
          }
        >
          <ul className="divide-y rounded-2xl border bg-card">
            {h.notifications.map((n) => (
              <li key={n.id}>
                <Link
                  href={n.data.appointmentId ? `/patient/appointments/${n.data.appointmentId}` : n.data.conversationId ? `/patient/messages?c=${n.data.conversationId}` : n.data.ticketId ? `/patient/support/${n.data.ticketId}` : "/patient/notifications"}
                  className="flex gap-3 p-4 hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                >
                  <Bell className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{n.title}</span>
                    <span className="block text-sm break-words text-muted-foreground">{n.body}</span>
                    <span className="block text-xs text-muted-foreground tabular">{formatDateTime(n.createdAt)}</span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 self-center text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
