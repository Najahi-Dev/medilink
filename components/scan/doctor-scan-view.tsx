import Link from "next/link";
import { ArrowLeft, Building2, CalendarClock, CircleAlert, FileText, HeartPulse, History, ShieldCheck, Stethoscope } from "lucide-react";
import { VisitStatusBadge } from "@/components/appointments/visit-status-badge";
import { PageHeader } from "@/components/page-parts";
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
  const facts = [
    p.patientId ? { label: "Patient ID", value: <span className="font-mono">{p.patientId}</span> } : null,
    p.age !== null ? { label: "Age", value: <span className="tabular">{p.age} years</span> } : null,
    p.gender ? { label: "Gender", value: GENDER[p.gender] } : null,
  ].filter(Boolean) as { label: string; value: React.ReactNode }[];

  return (
    <div className="space-y-6">
      {back}

      <header className="space-y-3">
        <h1 className="text-2xl leading-tight font-bold tracking-[-0.02em] sm:text-[1.75rem]">{p.name}</h1>
        {facts.length > 0 && (
          <dl className="flex flex-wrap items-center gap-2">
            {facts.map((f) => (
              <div key={f.label} className="inline-flex h-8 items-center gap-1.5 rounded-full border bg-card px-3 text-sm">
                <dt className="text-muted-foreground">{f.label}</dt>
                <dd className="font-medium">{f.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </header>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          {/* Below xl the sidebar comes last, so allergies show here first: safety before history. */}
          {p.medicalNotes && (
            <section aria-labelledby="allergies-top" className="xl:hidden rounded-2xl border border-status-pend-border bg-status-pend-bg p-4 text-status-pend-fg sm:p-5">
              <h2 id="allergies-top" className="flex items-center gap-2 font-semibold">
                <HeartPulse className="size-5" aria-hidden />
                Allergies and notes
              </h2>
              <p className="mt-1.5 whitespace-pre-line break-words">{p.medicalNotes}</p>
            </section>
          )}
          <section aria-labelledby="today" className="rounded-2xl border bg-card p-4 sm:p-6">
            <h2 id="today" className="flex items-center gap-2 text-base font-semibold">
              <CalendarClock className="size-5 text-brand" aria-hidden />
              This booking
            </h2>
            <div className="mt-4 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
              <div className="min-w-0 space-y-1">
                <p className="text-lg font-semibold tabular">{formatDateTimeIn(a.startsAt, tz)}</p>
                <p className="text-sm text-muted-foreground">
                  {a.service?.name ?? "Consultation"} · {d.isMine ? "with you" : `with ${a.doctor?.name ?? "another doctor"}`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <VisitStatusBadge status={a.status} />
                {a.consultationType === "online" && <StatusBadge status="video">Video</StatusBadge>}
              </div>
            </div>
            {a.reason && (
              <div className="mt-4 rounded-xl bg-surface-subtle px-4 py-3">
                <p className="text-xs font-semibold tracking-[0.02em] text-muted-foreground uppercase">Patient&apos;s note</p>
                <p className="mt-0.5 max-w-[65ch] break-words">{a.reason}</p>
              </div>
            )}
          </section>

          <section aria-labelledby="history" className="rounded-2xl border bg-card p-4 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="history" className="flex items-center gap-2 text-base font-semibold">
                <FileText className="size-5 text-brand" aria-hidden />
                Past medical history
              </h2>
              {d.records.length > 0 && (
                <span className="text-sm text-muted-foreground tabular">
                  {d.records.length} {d.records.length === 1 ? "note" : "notes"}
                </span>
              )}
            </div>
            {d.records.length ? (
              <ol className="mt-4 divide-y">
                {d.records.map((r) => (
                  <li key={r.id} className="py-4 first:pt-0 last:pb-0">
                    <article aria-labelledby={`r-${r.id}`} className="space-y-3">
                      <header>
                        <h3 id={`r-${r.id}`} className="font-semibold tabular">
                          {formatDayIn(r.visitAt, r.timezone)}
                          {r.service && <span className="font-normal text-muted-foreground"> · {r.service}</span>}
                        </h3>
                        <p className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                          <span className="inline-flex items-center gap-1.5">
                            <Stethoscope className="size-4 text-brand" aria-hidden />
                            {r.doctor}
                          </span>
                          {r.clinic && (
                            <span className="inline-flex items-center gap-1.5">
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
              <div className="mt-4 flex flex-col items-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center">
                <FileText className="size-7 text-brand" aria-hidden />
                <p className="text-muted-foreground">No consultation notes for this patient yet.</p>
              </div>
            )}
          </section>
        </div>

        <aside aria-label="About this patient" className="space-y-4 xl:sticky xl:top-20">
          {p.medicalNotes && (
            <section aria-labelledby="allergies" className="hidden xl:block rounded-2xl border border-status-pend-border bg-status-pend-bg p-4 text-status-pend-fg sm:p-5">
              <h2 id="allergies" className="flex items-center gap-2 font-semibold">
                <HeartPulse className="size-5" aria-hidden />
                Allergies and notes
              </h2>
              <p className="mt-1.5 whitespace-pre-line break-words">{p.medicalNotes}</p>
            </section>
          )}

          <section aria-labelledby="visits" className="rounded-2xl border bg-card p-4 sm:p-5">
            <h2 id="visits" className="flex items-center gap-2 text-base font-semibold">
              <History className="size-5 text-brand" aria-hidden />
              Past visits at this clinic
            </h2>
            {d.visits.length ? (
              <ul className="mt-3 divide-y text-sm">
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
              <p className="mt-2 text-sm text-muted-foreground">First visit at this clinic.</p>
            )}
          </section>

          <p className="flex items-start gap-2 px-1 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
            Opening a patient&apos;s history is recorded in the audit log.
          </p>
        </aside>
      </div>
    </div>
  );
}
