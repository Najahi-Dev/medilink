import type { Metadata } from "next";
import Link from "next/link";
import { Building2, CircleAlert, FileText, Stethoscope } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/page-parts";
import { RecordView } from "@/components/patient/record-view";
import type { RecordRow } from "@/components/patient/types";
import { PrintButton } from "@/components/reception/print-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { formatDayIn } from "@/lib/format-zoned";

export const metadata: Metadata = { title: "Visit records - MediLink" };

// Visit records (PT-6): what doctors chose to share after a visit (diagnosis, advice, medicines,
// follow-up), newest first, printable. Notes a doctor keeps private never reach the patient.
// GET /patient/records.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function RecordsPage() {
  await requireRole("patient");
  const result = await apiGet<{ items: RecordRow[] }>("patient/records");
  if (!result.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title="Visit records" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load your records</AlertTitle>
          <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      </div>
    );
  }
  const items = result.body.data.items;
  return (
    <div className="space-y-6">
      <PageHeader
        title="Visit records"
        description="Notes your doctors shared with you after a visit. For medical advice, always ask your doctor."
        actions={items.length ? <PrintButton label="Print records" /> : undefined}
      />
      {items.length ? (
        <ol className="space-y-4">
          {items.map((r) => (
            <li key={r.id}>
              <article aria-labelledby={`rec-${r.id}`} className="space-y-3 rounded-2xl border bg-card p-4 break-inside-avoid sm:p-6">
                <header className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 id={`rec-${r.id}`} className="text-lg font-semibold tracking-[-0.01em] tabular">
                    {formatDayIn(r.visitAt, r.timezone)}
                    {r.service && <span className="font-normal text-muted-foreground"> · {r.service}</span>}
                  </h2>
                  {r.appointmentId && (
                    <Link href={`/patient/appointments/${r.appointmentId}`} className="text-sm font-medium text-primary underline-offset-4 hover:underline print:hidden">
                      Open the appointment
                    </Link>
                  )}
                </header>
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
                <RecordView record={r} timezone={r.timezone} />
              </article>
            </li>
          ))}
        </ol>
      ) : (
        <EmptyState icon={FileText} title="No visit notes yet. After a visit, your doctor can share notes and medicines here." />
      )}
    </div>
  );
}
