import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, CalendarClock, CalendarPlus, CalendarX2, CircleAlert, Clock, History, Star } from "lucide-react";
import { cn } from "cn";
import { Pagination } from "@/components/admin/data-table";
import { EmptyState, PageHeader } from "@/components/page-parts";
import { AppointmentTile } from "@/components/patient/appointment-tile";
import type { PatientAppointment } from "@/components/patient/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { formatCount } from "@/lib/format";
import { hrefWith, param, type SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "My appointments - MediLink" };

// My appointments (PT-5, P9): Upcoming / Past / Cancelled. GET /patient/appointments?view=.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

type List = { view: string; items: PatientAppointment[]; counts: { upcoming: number; cancelled: number }; pagination: { page: number; limit: number; total: number; pages: number } };

const PATH = "/patient/appointments";
const VIEWS = [
  { value: "upcoming", label: "Upcoming", icon: CalendarClock },
  { value: "past", label: "Past", icon: History },
  { value: "cancelled", label: "Cancelled", icon: CalendarX2 },
];

export default async function MyAppointmentsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole("patient");
  const params = await searchParams;
  const view = ["past", "cancelled"].includes(param(params, "view") ?? "") ? param(params, "view")! : "upcoming";
  const page = param(params, "page");
  const result = await apiGet<List>(`patient/appointments?view=${view}${page ? `&page=${page}` : ""}`);
  if (!result.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title="My appointments" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load your appointments</AlertTitle>
          <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      </div>
    );
  }
  const d = result.body.data;
  return (
    <div className="space-y-6">
      <PageHeader
        title="My appointments"
        actions={
          <Link href="/patient/doctors" className={cn(buttonVariants(), "w-full sm:w-auto")}>
            <CalendarPlus aria-hidden />
            Book an appointment
          </Link>
        }
      />
      <nav aria-label="Show" className="-mx-4 flex gap-2 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:px-0">
        {VIEWS.map((v) => {
          const count = v.value === "upcoming" ? d.counts.upcoming : v.value === "cancelled" ? d.counts.cancelled : null;
          return (
            <Link
              key={v.value}
              href={v.value === "upcoming" ? PATH : `${PATH}?view=${v.value}`}
              aria-current={view === v.value ? "page" : undefined}
              className={cn(
                "inline-flex h-12 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-fine:h-10",
                view === v.value ? "border-2 border-primary bg-brand-soft text-primary-strong" : "border-border-strong bg-card hover:bg-accent",
              )}
            >
              <v.icon className="size-4" aria-hidden />
              {v.label}
              {count !== null && <span className="tabular">({formatCount(count)})</span>}
            </Link>
          );
        })}
      </nav>
      {d.items.length ? (
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {d.items.map((a) => (
            <li key={a.id}>
              <AppointmentTile
                a={a}
                extra={
                  a.status === "completed" && !a.reviewed ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-status-pend-border px-2 py-0.5 text-xs font-semibold text-status-pend-fg">
                      <Star className="size-3.5" aria-hidden />
                      Leave a review
                    </span>
                  ) : a.paid ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-status-conf-border bg-status-conf-bg px-2 py-0.5 text-xs font-semibold text-status-conf-fg">
                      <CalendarCheck className="size-3.5" aria-hidden />
                      Paid
                    </span>
                  ) : view === "upcoming" && (a.service?.price ?? 0) > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-status-pend-border bg-status-pend-bg px-2 py-0.5 text-xs font-semibold text-status-pend-fg">
                      <Clock className="size-3.5" aria-hidden />
                      Unpaid
                    </span>
                  ) : null
                }
              />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={view === "cancelled" ? CalendarX2 : view === "past" ? History : CalendarClock}
          title={view === "upcoming" ? "No upcoming appointments." : view === "past" ? "No past visits yet." : "No cancelled appointments."}
          action={
            view === "upcoming" ? (
              <Link href="/patient/doctors" className={buttonVariants({ variant: "outline" })}>
                Find a doctor
              </Link>
            ) : undefined
          }
        />
      )}
      {d.pagination.pages > 1 && <Pagination page={d.pagination.page} pages={d.pagination.pages} total={d.pagination.total} limit={d.pagination.limit} pageHref={(p) => hrefWith(PATH, params, { page: p > 1 ? p : null })} />}
    </div>
  );
}
