import Link from "next/link";
import { ArrowLeft, CalendarClock, CircleAlert, CreditCard, HeartPulse, IdCard, Printer, QrCode, Stethoscope, UserRound } from "lucide-react";
import { cn } from "cn";
import { VisitStatusBadge } from "@/components/appointments/visit-status-badge";
import { AppointmentDetails } from "@/components/clinic/appointments/appointment-details";
import { SOURCE_LABEL } from "@/components/clinic/appointments/types";
import { PageHeader } from "@/components/page-parts";
import { CheckInButton } from "@/components/reception/board-controls";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { formatDayKey, formatMoneyIn } from "@/lib/format";
import { formatDateTimeIn, formatDayIn, formatTimeIn } from "@/lib/format-zoned";
import type { Role } from "@/lib/types";
import { ScanLookup } from "./scan-lookup";
import { GENDER, type DeskScan } from "./types";

// A scanned appointment QR at the front desk (reception or clinic admin): the booking and the full
// patient record, with check-in, payment, print and the rest of the booking actions in the panel.
// GET /scan/:code (audited).

function Panel({ id, title, icon: Icon, children }: { id: string; title: string; icon: typeof IdCard; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="min-w-0 space-y-3 rounded-2xl border bg-card p-4 sm:p-6">
      <h2 id={id} className="flex items-center gap-2 text-lg font-semibold tracking-[-0.01em]">
        <Icon className="size-5 text-brand" aria-hidden />
        {title}
      </h2>
      {children}
    </section>
  );
}

function Rows({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="divide-y">
      {rows.map(([label, value]) => (
        <div key={label} className="grid gap-0.5 py-2.5 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4">
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="min-w-0 break-words">{value ?? "-"}</dd>
        </div>
      ))}
    </dl>
  );
}

export async function DeskScanView({ code, base, role }: { code: string; base: string; role: Role }) {
  await requireRole(role);
  const result = /^[A-Za-z0-9]{6,40}$/.test(code) ? await apiGet<DeskScan>(`scan/${code}`) : null;
  const back = (
    <Link href={`${base}/scan`} className="inline-flex h-12 items-center gap-1.5 rounded-lg text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring print:hidden pointer-fine:h-9">
      <ArrowLeft className="size-4" aria-hidden />
      Scan another
    </Link>
  );
  if (!result?.ok || result.body.data.kind !== "desk") {
    return (
      <div className="space-y-6">
        {back}
        <PageHeader title="Scanned booking" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>No booking at this clinic matches that code</AlertTitle>
          <AlertDescription>It may be for another clinic, or mistyped. Scan the QR again or type the booking reference.</AlertDescription>
        </Alert>
        <ScanLookup base={base} autoFocus />
      </div>
    );
  }
  const d = result.body.data;
  const a = d.appointment;
  const p = d.patient;
  const tz = d.timezone;
  const price = a.service?.price ?? 0;
  const paid = d.payments.filter((x) => x.status === "paid").reduce((n, x) => n + x.amount, 0);
  const canCheckIn = a.isToday && ["pending", "confirmed"].includes(a.status);

  return (
    <div className="space-y-6">
      {back}
      <PageHeader
        title={p?.name ?? "Patient"}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <VisitStatusBadge status={a.status} />
            {a.consultationType === "online" && <StatusBadge status="video">Video</StatusBadge>}
            {p?.patientId && <span className="font-mono text-sm">{p.patientId}</span>}
            {a.reference && <span className="font-mono text-sm text-muted-foreground">Booking {a.reference}</span>}
          </span>
        }
        actions={canCheckIn && p ? <CheckInButton id={a.id} name={p.name} /> : undefined}
      />

      {!a.isToday && !["cancelled", "no_show", "completed"].includes(a.status) && (
        <Alert variant="warning">
          <CalendarClock aria-hidden />
          <AlertTitle>This booking isn&apos;t for today</AlertTitle>
          <AlertDescription>
            It&apos;s on <span className="tabular">{formatDateTimeIn(a.startsAt, tz)}</span>. Today is <span className="tabular">{formatDayKey(d.today)}</span>.
          </AlertDescription>
        </Alert>
      )}
      {p && !p.isActive && (
        <Alert variant="warning">
          <CircleAlert aria-hidden />
          <AlertTitle>This patient&apos;s account is deactivated</AlertTitle>
          <AlertDescription>Ask a clinic admin before booking anything new.</AlertDescription>
        </Alert>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <Panel id="booking" title="Booking" icon={CalendarClock}>
            <Rows
              rows={[
                ["When", <span key="w" className="tabular">{formatDateTimeIn(a.startsAt, tz)}{a.endsAt && ` to ${formatTimeIn(a.endsAt, tz)}`}</span>],
                ["Doctor", a.doctor?.name ?? "-"],
                ["Service", a.service ? `${a.service.name}${price ? ` · ${formatMoneyIn(price, "LKR")}` : ""}` : "Consultation"],
                ["Visit", a.consultationType === "online" ? "Video call" : "At the clinic"],
                ["Booked via", SOURCE_LABEL[a.bookingSource]],
                ["Checked in", a.checkedInAt ? <span key="c" className="tabular">{formatTimeIn(a.checkedInAt, tz)}</span> : "Not yet"],
                ["Patient's note", a.reason ?? "-"],
              ]}
            />
          </Panel>

          {p && (
            <Panel id="patient" title="Patient" icon={UserRound}>
              <Rows
                rows={[
                  ["Patient ID", p.patientId ? <span key="i" className="font-mono">{p.patientId}</span> : "-"],
                  ["Age and gender", [p.age !== null ? `${p.age} years` : null, p.gender ? GENDER[p.gender] : null].filter(Boolean).join(", ") || "-"],
                  ["Date of birth", p.dateOfBirth ? <span key="d" className="tabular">{formatDayKey(p.dateOfBirth.slice(0, 10))}</span> : "-"],
                  ["NIC", p.nic ? <span key="n" className="font-mono">{p.nic}</span> : "-"],
                  ["Mobile", p.mobile ? <a key="m" href={`tel:${p.mobile}`} className="text-primary underline-offset-4 hover:underline tabular">{p.mobile}</a> : "-"],
                  ["Email", p.email ?? "-"],
                  ["Address", p.address ?? "-"],
                  ["Emergency contact", p.emergencyContact ? [p.emergencyContact.name, p.emergencyContact.phone].filter(Boolean).join(" · ") : "-"],
                ]}
              />
              {p.medicalNotes && (
                <div className="rounded-xl border border-status-pend-border bg-status-pend-bg p-3 text-status-pend-fg">
                  <p className="flex items-center gap-1.5 text-sm font-semibold">
                    <HeartPulse className="size-4" aria-hidden />
                    Allergies and notes from the patient
                  </p>
                  <p className="mt-1 whitespace-pre-line break-words">{p.medicalNotes}</p>
                </div>
              )}
              <Link href={`${base}/patients/${p.id}`} className={buttonVariants({ variant: "outline" })}>
                <IdCard aria-hidden />
                Open full patient record
              </Link>
            </Panel>
          )}
        </div>

        <aside aria-label="At the desk" className="space-y-4 lg:sticky lg:top-20">
          <section aria-labelledby="pay" className="space-y-3 rounded-2xl border bg-card p-4 sm:p-6">
            <h2 id="pay" className="flex items-center gap-2 text-base font-semibold">
              <CreditCard className="size-5 text-brand" aria-hidden />
              Payment
            </h2>
            {price === 0 ? (
              <p className="text-sm text-muted-foreground">No fee for this booking.</p>
            ) : (
              <p className="flex flex-wrap items-center gap-2">
                <StatusBadge status={paid >= price ? "confirmed" : "pending"}>{paid >= price ? "Paid" : "Not paid"}</StatusBadge>
                <span className={cn("tabular", paid < price && "font-semibold")}>{paid >= price ? formatMoneyIn(paid, "LKR") : `${formatMoneyIn(price - paid, "LKR")} due`}</span>
              </p>
            )}
            {d.payments
              .filter((x) => x.status === "paid")
              .map((x) => (
                <p key={x.id} className="text-sm text-muted-foreground tabular">
                  {formatMoneyIn(x.amount, x.currency)} by {x.method === "gateway" ? "online payment" : x.method}
                  {x.paidAt && ` · ${formatDayIn(x.paidAt, tz)}`}
                </p>
              ))}
          </section>

          <div className="grid gap-2">
            <AppointmentDetails row={{ id: a.id, startsAt: a.startsAt, patient: p ? { name: p.name } : null }} timezone={tz} today={d.today} desk={base === "/reception"} manage />
            {!["cancelled", "no_show"].includes(a.status) && base === "/reception" && (
              <a href={`/reception/slip/${a.id}`} target="_blank" rel="noopener" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "justify-start")}>
                <Printer aria-hidden className="text-brand" />
                Print slip
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            )}
          </div>

          {d.upcoming.length > 0 && (
            <section aria-labelledby="next" className="space-y-2 rounded-2xl border bg-card p-4 sm:p-6">
              <h2 id="next" className="flex items-center gap-2 text-base font-semibold">
                <Stethoscope className="size-5 text-brand" aria-hidden />
                Other bookings here
              </h2>
              <ul className="space-y-1 text-sm">
                {d.upcoming.map((u) => (
                  <li key={u.id} className="tabular">
                    {formatDateTimeIn(u.startsAt, tz)} <span className="text-muted-foreground">· {u.doctor}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <QrCode className="mt-0.5 size-4 shrink-0" aria-hidden />
            Opening a scanned booking is recorded in the audit log.
          </p>
        </aside>
      </div>
    </div>
  );
}
