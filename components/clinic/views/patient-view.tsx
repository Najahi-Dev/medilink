import Link from "next/link";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";
import { ArrowLeft, CalendarPlus, KeyRound, CalendarCheck, CalendarClock, CalendarDays, CircleAlert, CreditCard, IdCard, MessageSquareText, ShieldCheck, UserX } from "lucide-react";
import { VisitStatusBadge } from "@/components/appointments/visit-status-badge";
import { EditPatientButton, PatientStatusButton } from "@/components/clinic/patients/patient-actions";
import type { PatientDetail } from "@/components/clinic/patients/types";
import { EmptyState, PageHeader, StatTile } from "@/components/page-parts";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import type { Role } from "@/lib/types";
import { apiGet } from "@/lib/backend/api";
import { formatDayKey, formatMoneyIn } from "@/lib/format";
import { dayKeyIn, formatDateTimeIn, formatDayIn } from "@/lib/format-zoned";

const SHOWN = 10;

// One patient (C6): details, visits at this clinic, requests and payments, and account actions.
// Opening this page is recorded in the audit log. GET /clinic/patients/:id.

const TICKET: Record<string, string> = { open: "New", in_progress: "In progress", waiting: "Waiting for reply", resolved: "Resolved", closed: "Closed" };

function Panel({ id, icon: Icon, title, children }: { id: string; icon: typeof IdCard; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
      <h2 id={id} className="flex items-center gap-2 text-lg font-semibold tracking-[-0.01em]">
        <Icon className="size-5 text-brand" aria-hidden />
        {title}
      </h2>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5 py-2.5 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

/** Shared by /admin and /reception: `base` is the area's path, `role` the role that may open it. */
export async function PatientView({ params, base = "/admin", role = "clinic_admin" }: { params: Promise<{ id: string }>; base?: string; role?: Role }) {
  await requireRole(role);
  const { id } = await params;
  const result = /^[a-f0-9]{24}$/i.test(id) ? await apiGet<PatientDetail>(`clinic/patients/${id}`) : null;
  const back = (
    <Link href={`${base}/patients`} className="inline-flex h-12 items-center gap-1.5 rounded-lg text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring pointer-fine:h-9">
      <ArrowLeft className="size-4" aria-hidden />
      All patients
    </Link>
  );

  if (!result?.ok) {
    return (
      <div className="space-y-6">
        {back}
        <PageHeader title="Patient" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t find this patient</AlertTitle>
          <AlertDescription>{result?.body.message || "They may not have visited this clinic. Go back to the list and try again."}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const p = result.body.data;
  const TZ = p.timezone;
  const prefs = [p.notificationPreferences.inApp && "In MediLink", p.notificationPreferences.email && "Email", p.notificationPreferences.sms && "SMS"].filter(Boolean).join(", ");

  return (
    <div className="space-y-6">
      {back}
      <PageHeader
        title={p.name}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            {p.isActive ? <StatusBadge status="confirmed">Active</StatusBadge> : <StatusBadge status="cancelled">Deactivated</StatusBadge>}
            {p.patientId && <span className="font-mono text-sm">{p.patientId}</span>}
          </span>
        }
      />

      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="At a glance">
        <li>
          <StatTile label="Visits here" value={p.stats.visits} icon={CalendarCheck} hint={`${p.stats.total} bookings in all`} />
        </li>
        <li>
          <StatTile label="Missed" value={p.stats.missed} icon={UserX} hint="No-shows" />
        </li>
        <li>
          <StatTile label="Last visit" value={p.stats.lastVisit ? formatDayIn(p.stats.lastVisit, TZ) : "-"} icon={CalendarDays} />
        </li>
        <li>
          <StatTile label="Next visit" value={p.stats.nextVisit ? formatDayIn(p.stats.nextVisit, TZ) : "-"} icon={CalendarClock} />
        </li>
      </ul>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <Panel id="visits" icon={CalendarDays} title="Appointments at this clinic">
            {p.appointments.length ? (
              <ul className="divide-y">
                {p.appointments.slice(0, SHOWN).map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 first:pt-0 last:pb-0">
                    <span className="min-w-0">
                      <span className="block font-medium tabular">{formatDateTimeIn(a.startsAt, TZ)}</span>
                      <span className="block text-sm break-words text-muted-foreground">
                        {a.doctor?.name ?? "Doctor"}
                        {a.service ? ` · ${a.service.name}` : ""}
                        {a.consultationType === "online" ? " · Video" : ""}
                        {a.cancellationReason ? ` · ${a.cancellationReason}` : ""}
                      </span>
                    </span>
                    <VisitStatusBadge status={a.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={CalendarDays} title="No appointments at this clinic yet." />
            )}
            {p.appointments.length > SHOWN && p.patientId && (
              <Link
                href={`${base}/appointments?search=${p.patientId}&from=${dayKeyIn(p.appointments[p.appointments.length - 1].startsAt, TZ)}&to=${dayKeyIn(p.appointments[0].startsAt, TZ)}`}
                className="inline-flex h-12 items-center gap-1.5 rounded-lg text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring pointer-fine:h-9"
              >
                See all {p.appointments.length} in Appointments
              </Link>
            )}
          </Panel>

          <Panel id="requests" icon={MessageSquareText} title="Requests and complaints">
            {p.requests.length ? (
              <ul className="divide-y">
                {p.requests.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                    <span className="min-w-0">
                      <span className="block font-medium break-words">{r.subject}</span>
                      <span className="block text-sm text-muted-foreground tabular">{formatDateTimeIn(r.createdAt, TZ)}</span>
                    </span>
                    <span className="text-sm text-muted-foreground">{TICKET[r.status] ?? r.status}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No requests from this patient.</p>
            )}
          </Panel>

          {p.payments.length > 0 && (
            <Panel id="payments" icon={CreditCard} title="Payments">
              <ul className="divide-y">
                {p.payments.map((pay) => (
                  <li key={pay.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm first:pt-0 last:pb-0">
                    <span className="font-semibold tabular">{formatMoneyIn(pay.amount, pay.currency)}</span>
                    <span className="text-muted-foreground capitalize">{pay.method}</span>
                    <span className="text-muted-foreground tabular">{formatDayIn(pay.paidAt ?? pay.createdAt, TZ)}</span>
                    <span className="font-medium capitalize">{pay.status}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>

        <div className="min-w-0 space-y-6">
          <Panel id="details" icon={IdCard} title="Details">
            <dl className="divide-y">
              <Row label="Phone">{p.mobile ? <a href={`tel:${p.mobile}`} className="text-primary underline-offset-4 hover:underline tabular">{p.mobile}</a> : "-"}</Row>
              <Row label="Email">{p.email ?? "-"}</Row>
              <Row label="NIC">{p.nic ? <span className="font-mono">{p.nic}</span> : "-"}</Row>
              <Row label="Date of birth">{p.dateOfBirth ? <span className="tabular">{formatDayKey(p.dateOfBirth.slice(0, 10))}</span> : "-"}</Row>
              <Row label="Messages">{prefs || "None (sign-in codes only)"}</Row>
              <Row label="Profile">{p.isProfileComplete ? "Complete" : "Not finished yet"}</Row>
              <Row label="Joined">
                <span className="tabular">{formatDayIn(p.createdAt, TZ)}</span>
              </Row>
            </dl>
          </Panel>

          {role === "reception" ? (
            <Panel id="account" icon={ShieldCheck} title="At the desk">
              <div className="grid gap-2">
                {p.isActive && (
                  <Link href={`${base}/book?patient=${p.id}`} className={buttonVariants({ size: "lg" })}>
                    <CalendarPlus aria-hidden />
                    Book appointment
                  </Link>
                )}
                <EditPatientButton patient={p} />
                <Link href={`${base}/patients/${p.id}/recovery`} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "justify-start")}>
                  <KeyRound aria-hidden className="text-brand" />
                  Patient ID or contact change
                </Link>
              </div>
              <p className="text-sm text-muted-foreground">Phone and email change only after checking the patient&apos;s NIC and date of birth, with a code sent to the new number or email.</p>
            </Panel>
          ) : (
            <Panel id="account" icon={ShieldCheck} title="Account">
              <div className="grid gap-2">
                <EditPatientButton patient={p} />
                <PatientStatusButton patient={p} />
              </div>
              <p className="text-sm text-muted-foreground">Phone, email and NIC change at reception, with a code sent to the new number or email.</p>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
