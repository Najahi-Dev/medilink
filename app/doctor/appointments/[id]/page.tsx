import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ClipboardList, UserRound } from "lucide-react";
import { PageHeader } from "@/components/page-parts";
import { VisitStatusBadge, type VisitStatus } from "@/components/appointments/visit-status-badge";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { formatDateTime, formatTime } from "@/lib/format";
import { cn } from "cn";

export const metadata: Metadata = { title: "Appointment - MediLink" };
export const instant = false;

type Detail = {
  appointment: {
    _id: string;
    bookingReference: string | null;
    startsAt: string;
    endsAt: string | null;
    consultationType: "in_person" | "online";
    reason: string | null;
    status: VisitStatus;
    statusHistory: { status: VisitStatus; at: string }[];
    patientId: { name: string; patientId: string | null; mobile: string | null; email: string | null } | null;
    serviceId: { name: string } | null;
  };
  consultation: {
    diagnosis: string | null;
    notes: string | null;
    prescriptions: { medicine: string; dosage: string; frequency: string; duration: string; instructions: string }[];
    followUpAt: string | null;
    status: "draft" | "submitted";
  } | null;
};

export default async function DoctorAppointmentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("doctor");
  const { id } = await params;
  const result = await apiGet<Detail>(`appointments/doctor/mine/${id}`);

  if (!result.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title="Appointment" />
        <div role="alert" className="rounded-xl border border-status-canc-border bg-status-canc-bg p-4 text-sm text-status-canc-fg">
          {result.body.message || "We couldn't load this appointment."}
        </div>
      </div>
    );
  }

  const { appointment, consultation } = result.body.data;
  const patient = appointment.patientId;
  const canConsult = ["confirmed", "arrived", "in_progress", "completed"].includes(appointment.status);
  const consultationLabel = consultation
    ? consultation.status === "submitted"
      ? "Edit consultation"
      : "Continue draft"
    : "Add consultation information";

  return (
    <div className="space-y-6">
      <Link href="/doctor/appointments" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "w-fit")}>
        <ArrowLeft aria-hidden />
        Appointments
      </Link>
      <PageHeader
        title={`${appointment.serviceId?.name ?? "Consultation"} - ${patient?.name ?? "Patient"}`}
        description={`Reference ${appointment.bookingReference ?? appointment._id}`}
        actions={<VisitStatusBadge status={appointment.status} />}
      />

      <div className="grid items-start gap-6 xl:grid-cols-[22rem_minmax(0,1fr)]">
        <aside className="rounded-xl border border-border bg-card p-5" aria-labelledby="patient-title">
          <div className="flex items-center gap-3">
            <span className="grid size-12 place-items-center rounded-xl bg-brand-soft text-primary">
              <UserRound aria-hidden />
            </span>
            <div className="min-w-0">
              <h2 id="patient-title" className="text-lg font-semibold break-words">{patient?.name ?? "Unknown patient"}</h2>
              {patient?.patientId && <p className="font-mono text-xs text-muted-foreground">{patient.patientId}</p>}
            </div>
          </div>
          {patient?.mobile && <p className="mt-4 text-sm text-muted-foreground">{patient.mobile}</p>}
          {patient?.email && <p className="mt-1 break-words text-sm text-muted-foreground">{patient.email}</p>}
        </aside>

        <div className="min-w-0 space-y-6">
          <section className="rounded-xl border border-border bg-card p-5" aria-labelledby="visit-title">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h2 id="visit-title" className="text-base font-semibold">Visit</h2>
              {canConsult && (
                <Link href={`/doctor/appointments/${appointment._id}/consultation`} className={cn(buttonVariants({ variant: "default" }))}>
                  <ClipboardList aria-hidden />
                  {consultationLabel}
                </Link>
              )}
            </div>
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-muted-foreground">Date and time</dt>
                <dd className="mt-1 font-medium tabular">{formatDateTime(appointment.startsAt)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Ends</dt>
                <dd className="mt-1 font-medium tabular">{appointment.endsAt ? formatTime(appointment.endsAt) : "-"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Type</dt>
                <dd className="mt-1">
                  {appointment.consultationType === "online"
                    ? <StatusBadge status="video">Video visit</StatusBadge>
                    : <StatusBadge status="confirmed">In person</StatusBadge>}
                </dd>
              </div>
            </dl>
            <div className="mt-5 border-t border-border pt-5">
              <h3 className="text-sm font-semibold">Reason for visit</h3>
              <p className="mt-1 text-sm text-muted-foreground break-words">{appointment.reason || "No reason recorded."}</p>
            </div>
          </section>

          <section className="rounded-xl border border-border bg-card p-5" aria-labelledby="consultation-title">
            <h2 id="consultation-title" className="text-base font-semibold">Consultation information</h2>
            {consultation ? (
              <dl className="mt-4 space-y-4 text-sm">
                {consultation.diagnosis && (
                  <div>
                    <dt className="font-medium text-muted-foreground">Findings and diagnosis</dt>
                    <dd className="mt-1 whitespace-pre-wrap break-words">{consultation.diagnosis}</dd>
                  </div>
                )}
                {consultation.notes && (
                  <div>
                    <dt className="font-medium text-muted-foreground">Advice and notes</dt>
                    <dd className="mt-1 whitespace-pre-wrap break-words">{consultation.notes}</dd>
                  </div>
                )}
              </dl>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                {canConsult
                  ? "Nothing recorded yet. Add findings, advice and prescriptions during or after the visit."
                  : "No consultation took place."}
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
