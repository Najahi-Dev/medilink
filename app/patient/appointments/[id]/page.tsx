import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Building2, CircleAlert, ClipboardList, CreditCard, FileText, History, MapPin, MessagesSquare, Phone, Star, Stethoscope, Video } from "lucide-react";
import { visitStatusLabel, VisitStatusBadge, type VisitStatus } from "@/components/appointments/visit-status-badge";
import { PageHeader } from "@/components/page-parts";
import { AddToCalendar } from "@/components/patient/add-to-calendar";
import { AppointmentQr } from "@/components/patient/appointment-qr";
import { CancelAppointment, RescheduleAppointment, ReviewForm } from "@/components/patient/appointment-actions";
import { PayNowButton } from "@/components/patient/pay-now";
import { RecordView } from "@/components/patient/record-view";
import { directionsUrl, type AppointmentDetail } from "@/components/patient/types";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { formatMoneyIn } from "@/lib/format";
import { formatDateTimeIn, formatDayIn, formatTimeIn } from "@/lib/format-zoned";

export const metadata: Metadata = { title: "Appointment - MediLink" };

// One of my appointments (PT-5, P10 to P12): when and where, status timeline, payment, and what I
// can do (move, cancel, pay, review, message the clinic), plus the visit notes my doctor shared.
// GET /patient/appointments/:id.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

function Panel({ id, title, icon: Icon, children }: { id: string; title: string; icon: typeof Star; children: React.ReactNode }) {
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

export default async function AppointmentPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("patient");
  const { id } = await params;
  const result = /^[a-f0-9]{24}$/i.test(id) ? await apiGet<AppointmentDetail>(`patient/appointments/${id}`) : null;
  const back = (
    <Link href="/patient/appointments" className="inline-flex h-12 items-center gap-1.5 rounded-lg text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring pointer-fine:h-9">
      <ArrowLeft className="size-4" aria-hidden />
      My appointments
    </Link>
  );
  if (!result?.ok) {
    return (
      <div className="space-y-6">
        {back}
        <PageHeader title="Appointment" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t find this appointment</AlertTitle>
          <AlertDescription>Go back to your appointments and open it again.</AlertDescription>
        </Alert>
      </div>
    );
  }
  const a = result.body.data;
  const qr = await apiGet<{ code: string; url: string; svg: string }>(`patient/appointments/${id}/qr`);
  const tz = a.clinic?.timezone ?? "Asia/Colombo";
  const when = formatDateTimeIn(a.startsAt, tz);
  const active = ["pending", "confirmed", "arrived", "in_progress"].includes(a.status);
  const price = a.service?.price ?? 0;

  return (
    <div className="space-y-6">
      {back}
      <PageHeader
        title={`${a.service?.name ?? "Appointment"} with ${a.doctor?.name ?? "your doctor"}`}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <VisitStatusBadge status={a.status} />
            {a.consultationType === "online" && <StatusBadge status="video">Video</StatusBadge>}
            {a.reference && <span className="font-mono text-sm">{a.reference}</span>}
          </span>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <section aria-labelledby="when" className="rounded-2xl border bg-card p-4 sm:p-6">
            <h2 id="when" className="sr-only">
              When and where
            </h2>
            <p className="text-2xl font-bold tracking-[-0.02em] tabular">{formatTimeIn(a.startsAt, tz)}</p>
            <p className="text-lg font-semibold tabular">{formatDayIn(a.startsAt, tz)}</p>
            <p className="text-sm text-muted-foreground">
              Clinic time{a.endsAt && <span className="tabular">, until {formatTimeIn(a.endsAt, tz)}</span>}
            </p>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex items-start gap-2">
                <dt>
                  <Stethoscope className="mt-0.5 size-4 text-brand" aria-hidden />
                  <span className="sr-only">Doctor</span>
                </dt>
                <dd>
                  {a.doctor ? (
                    <Link href={`/patient/doctors/${a.doctor.id}`} className="font-medium text-primary underline-offset-4 hover:underline">
                      {a.doctor.name}
                    </Link>
                  ) : (
                    "Doctor"
                  )}
                </dd>
              </div>
              {a.consultationType === "online" ? (
                <div className="flex items-start gap-2">
                  <dt>
                    <Video className="mt-0.5 size-4 text-brand" aria-hidden />
                    <span className="sr-only">Where</span>
                  </dt>
                  <dd>Video call. The clinic sends you the link before your visit.</dd>
                </div>
              ) : (
                a.clinic && (
                  <div className="flex items-start gap-2">
                    <dt>
                      <Building2 className="mt-0.5 size-4 text-brand" aria-hidden />
                      <span className="sr-only">Clinic</span>
                    </dt>
                    <dd className="min-w-0 break-words">
                      <span className="font-medium">{a.clinic.name}</span>
                      {a.clinic.address && <span className="block text-muted-foreground">{[a.clinic.address, a.clinic.city].filter(Boolean).join(", ")}</span>}
                    </dd>
                  </div>
                )
              )}
              {a.reason && (
                <div className="flex items-start gap-2">
                  <dt>
                    <ClipboardList className="mt-0.5 size-4 text-brand" aria-hidden />
                    <span className="sr-only">Reason</span>
                  </dt>
                  <dd className="break-words">{a.reason}</dd>
                </div>
              )}
            </dl>
            {active && (
              <div className="mt-4 flex flex-wrap gap-2">
                {a.clinic && a.consultationType === "in_person" && (
                  <a href={directionsUrl(a.clinic)} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline" })}>
                    <MapPin aria-hidden />
                    Directions
                    <span className="sr-only"> (opens Google Maps)</span>
                  </a>
                )}
                {a.clinic?.phone && (
                  <a href={`tel:${a.clinic.phone}`} className={buttonVariants({ variant: "outline" })}>
                    <Phone aria-hidden />
                    Call the clinic
                  </a>
                )}
                <AddToCalendar
                  title={`${a.service?.name ?? "Appointment"} with ${a.doctor?.name ?? "your doctor"}`}
                  startsAt={a.startsAt}
                  endsAt={a.endsAt}
                  location={a.consultationType === "online" ? "Video visit" : [a.clinic?.name, a.clinic?.address].filter(Boolean).join(", ")}
                  details={`MediLink booking ${a.reference ?? ""}`.trim()}
                  reference={a.reference ?? a.id}
                />
              </div>
            )}
            {a.cancellation && (
              <p className="mt-4 rounded-xl bg-status-canc-bg p-3 text-sm text-status-canc-fg">
                Cancelled{a.cancellation.requestedBy === "patient" ? " by you" : a.cancellation.requestedBy ? " by the clinic" : ""}
                {a.cancellation.reason && `: ${a.cancellation.reason}`}
              </p>
            )}
          </section>

          {a.record && (
            <Panel id="record" title="Visit notes from your doctor" icon={FileText}>
              <RecordView record={a.record} timezone={tz} />
            </Panel>
          )}

          {(a.canReview || a.review) && (
            <Panel id="review" title="Your review" icon={Star}>
              {a.review ? (
                <div>
                  <p className="font-medium tabular">{a.review.rating} out of 5</p>
                  {a.review.comment && <p className="mt-1 max-w-[65ch] break-words">{a.review.comment}</p>}
                  <p className="mt-1 text-sm text-muted-foreground">Thank you. It&apos;s shown on the doctor&apos;s profile.</p>
                </div>
              ) : (
                <ReviewForm appointmentId={a.id} doctor={a.doctor?.name ?? "your doctor"} />
              )}
            </Panel>
          )}

          {a.history.length > 0 && (
            <Panel id="history" title="Timeline" icon={History}>
              <ol className="space-y-2 border-l-2 pl-4">
                {a.history.map((h, i) => (
                  <li key={i} className="text-sm">
                    <span className="font-medium">{visitStatusLabel(h.status as VisitStatus)}</span>
                    <span className="text-muted-foreground tabular"> · {formatDateTimeIn(h.at, tz)}</span>
                    {h.by && <span className="text-muted-foreground"> · {h.by}</span>}
                    {h.note && <span className="block text-muted-foreground">{h.note}</span>}
                  </li>
                ))}
              </ol>
            </Panel>
          )}
        </div>

        <aside aria-label="What you can do" className="space-y-4 lg:sticky lg:top-20">
          {!["cancelled", "no_show"].includes(a.status) && <AppointmentQr appointmentId={a.id} reference={a.reference} initial={qr.ok ? qr.body.data : null} stacked />}
          {active && (
            <section aria-labelledby="changes" className="space-y-3 rounded-2xl border bg-card p-4 sm:p-6">
              <h2 id="changes" className="text-base font-semibold">
                Need to change it?
              </h2>
              {a.policy.canReschedule && a.doctor && <RescheduleAppointment id={a.id} doctorId={a.doctor.id} timezone={tz} />}
              {a.policy.canCancel && <CancelAppointment id={a.id} when={when} />}
              {a.policy.withinCutoff && (
                <p className="text-sm text-muted-foreground">
                  It&apos;s less than {a.policy.cutoffHours} hours away, so changes are made by the clinic. Please call or message them.
                </p>
              )}
              {!a.policy.canCancel && !a.policy.withinCutoff && <p className="text-sm text-muted-foreground">This visit has started. Please speak to the clinic.</p>}
              {a.policy.cutoffHours > 0 && a.policy.canCancel && <p className="text-xs text-muted-foreground">You can change it online up to {a.policy.cutoffHours} hours before.</p>}
            </section>
          )}

          {price > 0 && (a.paid || active) && (
            <section aria-labelledby="payment" className="space-y-3 rounded-2xl border bg-card p-4 sm:p-6">
              <h2 id="payment" className="flex items-center gap-2 text-base font-semibold">
                <CreditCard className="size-5 text-brand" aria-hidden />
                Payment
              </h2>
              {a.paid ? (
                <p className="flex items-center gap-2">
                  <StatusBadge status="confirmed">Paid</StatusBadge>
                  <span className="tabular">{formatMoneyIn(price, "LKR")}</span>
                </p>
              ) : (
                <p className="text-sm">
                  <span className="font-semibold tabular">{formatMoneyIn(price, "LKR")}</span> {a.payable ? "to pay at the clinic, or online now." : "to pay at the clinic."}
                </p>
              )}
              {a.payable && <PayNowButton appointmentId={a.id} amount={price} className="w-full" />}
              {a.payments.some((p) => p.status === "failed") && !a.paid && <p className="text-sm text-status-canc-fg">Your last online payment didn&apos;t go through. You can try again or pay at the clinic.</p>}
            </section>
          )}

          {a.clinic && (
            <Link href={`/patient/messages?new=${a.clinic.id}&appointment=${a.id}`} className={buttonVariants({ variant: "outline", size: "lg", className: "w-full" })}>
              <MessagesSquare aria-hidden />
              Message the clinic
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}
