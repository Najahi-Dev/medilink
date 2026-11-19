import Link from "next/link";
import { ArrowLeft, Building2, CalendarClock, CircleAlert, FileText, HeartPulse, History, Stethoscope } from "lucide-react";
import { VisitStatusBadge } from "@/components/appointments/visit-status-badge";
import { EmptyState, PageHeader } from "@/components/page-parts";
import { RecordView } from "@/components/patient/record-view";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { formatDateTimeIn, formatDayIn } from "@/lib/format-zoned";
import { ScanLookup } from "./scan-lookup";
import { GENDER, type DoctorScan } from "./types";

// A scanned appointment QR in the doctor's area: who the patient is, their allergies and notes,
// and their past medical history (submitted consultation notes from every MediLink visit, newest
// first) plus past visits at this clinic. GET /scan/:code (audited).

export async function DoctorScanView({ code }: { code: string }) {
  await requireRole("doctor");
  const result = /^[A-Za-z0-9]{6,40}$/.test(code) ? await apiGet<DoctorScan>(`scan/${code}`) : null;
  const back = (
    <Link href="/doctor/scan" className="inline-flex h-12 items-center gap-1.5 rounded-lg text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring pointer-fine:h-9">
      <ArrowLeft className="size-4" aria-hidden />
      Scan another
    </Link>
  );
  if (!result?.ok || result.body.data.kind !== "doctor") {
    return (
      <div className="space-y-6">
        {back}
        <PageHeader title="Patient history" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>No booking at your clinic matches that code</AlertTitle>
          <AlertDescription>Scan the patient&apos;s QR again, or type the booking reference.</AlertDescription>
        </Alert>
        <ScanLookup base="/doctor" autoFocus />
      </div>
    );
  }
  const d = result.body.data;
  const a = d.appointment;
  const p = d.patient;
  const tz = d.timezone;
  return (
    <div className="space-y-6">
      {back}
      <PageHeader
        title={p.name}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            {p.patientId && <span className="font-mono text-sm">{p.patientId}</span>}
            <span>{[p.age !== null ? `${p.age} years` : null, p.gender ? GENDER[p.gender] : null].filter(Boolean).join(", ")}</span>
          </span>
        }
      />

      <section aria-labelledby="today" className="rounded-2xl border bg-card p-4 sm:p-6">
        <h2 id="today" className="flex items-center gap-2 text-base font-semibold">
          <CalendarClock className="size-5 text-brand" aria-hidden />
          This booking
        </h2>
        <p className="mt-2 flex flex-wrap items-center gap-2">
          <span className="font-medium tabular">{formatDateTimeIn(a.startsAt, tz)}</span>
          <VisitStatusBadge status={a.status} />
          {a.consultationType === "online" && <StatusBadge status="video">Video</StatusBadge>}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {a.service?.name ?? "Consultation"} · {d.isMine ? "with you" : `with ${a.doctor?.name ?? "another doctor"}`}
        </p>
        {a.reason && <p className="mt-2 max-w-[65ch] break-words">Patient&apos;s note: {a.reason}</p>}
      </section>

      {p.medicalNotes && (
        <div className="rounded-2xl border border-status-pend-border bg-status-pend-bg p-4 text-status-pend-fg">
          <p className="flex items-center gap-1.5 font-semibold">
            <HeartPulse className="size-5" aria-hidden />
            Allergies and notes from the patient
          </p>
          <p className="mt-1 max-w-[70ch] whitespace-pre-line break-words">{p.medicalNotes}</p>
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="history" className="min-w-0 space-y-3">
          <h2 id="history" className="flex items-center gap-2 text-[1.375rem] font-semibold tracking-[-0.015em]">
            <FileText className="size-5 text-brand" aria-hidden />
            Past medical history
          </h2>
          {d.records.length ? (
            <ol className="space-y-4">
              {d.records.map((r) => (
                <li key={r.id}>
                  <article aria-labelledby={`r-${r.id}`} className="space-y-3 rounded-2xl border bg-card p-4 sm:p-5">
                    <header>
                      <h3 id={`r-${r.id}`} className="font-semibold tabular">
                        {formatDayIn(r.visitAt, r.timezone)}
                        {r.service && <span className="font-normal text-muted-foreground"> · {r.service}</span>}
                      </h3>
                      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                          <Stethoscope className="size-4 text-brand" aria-hidden />
                          {r.doctor}
                        </span>
                        {r.clinic && (
                          <span className="flex items-center gap-1.5">
                            <Building2 className="size-4 text-brand" aria-hidden />
                            {r.clinic}
                          </span>
                        )}
                      </p>
                    </header>
                    <RecordView record={r} timezone={r.timezone} />
                  </article>
                </li>
              ))}
            </ol>
          ) : (
            <EmptyState icon={FileText} title="No consultation notes for this patient yet." />
          )}
        </section>

        <aside aria-labelledby="visits" className="space-y-3 rounded-2xl border bg-card p-4 sm:p-6">
          <h2 id="visits" className="flex items-center gap-2 text-base font-semibold">
            <History className="size-5 text-brand" aria-hidden />
            Past visits at this clinic
          </h2>
          {d.visits.length ? (
            <ul className="divide-y text-sm">
              {d.visits.map((v) => (
                <li key={v.id} className="space-y-1 py-2.5 first:pt-0 last:pb-0">
                  <p className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium tabular">{formatDayIn(v.startsAt, tz)}</span>
                    <VisitStatusBadge status={v.status} />
                  </p>
                  <p className="text-muted-foreground">
                    {v.doctor}
                    {v.service && ` · ${v.service}`}
                  </p>
                  {v.reason && <p className="break-words">{v.reason}</p>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">First visit at this clinic.</p>
          )}
        </aside>
      </div>
      <p className="text-xs text-muted-foreground">Opening a patient&apos;s history is recorded in the audit log.</p>
    </div>
  );
}
