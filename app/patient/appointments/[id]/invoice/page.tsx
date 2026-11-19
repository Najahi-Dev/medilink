import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CircleAlert } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { PageHeader } from "@/components/page-parts";
import type { PatientAppointment } from "@/components/patient/types";
import { QrImage } from "@/components/qr-image";
import { PrintButton } from "@/components/reception/print-button";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { formatMoneyIn } from "@/lib/format";
import { formatDateTimeIn, formatDayIn } from "@/lib/format-zoned";

export const metadata: Metadata = { title: "Invoice - MediLink" };

// Appointment invoice (patient): clinic, patient, the visit, fee, what's paid and what's due, and the
// appointment QR to show at the desk. Prints on one page with the app around it hidden.
// GET /patient/appointments/:id/invoice.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

type Invoice = {
  number: string;
  issuedAt: string;
  appointment: PatientAppointment;
  clinic: { name: string; address: string | null; phone: string | null; email: string | null } | null;
  patient: { name: string; patientId: string | null; email: string | null; mobile: string | null };
  lines: { description: string; amount: number }[];
  total: number;
  paid: number;
  due: number;
  currency: string;
  payments: { id: string; amount: number; method: string; paidAt: string | null }[];
  qr: { code: string; url: string; svg: string };
};

const METHOD: Record<string, string> = { cash: "Cash", card: "Card", gateway: "Online (PayHere)" };

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("patient");
  const { id } = await params;
  const result = /^[a-f0-9]{24}$/i.test(id) ? await apiGet<Invoice>(`patient/appointments/${id}/invoice`) : null;
  const back = (
    <Link href={`/patient/appointments/${id}`} className="inline-flex h-12 items-center gap-1.5 rounded-lg text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring print:hidden pointer-fine:h-9">
      <ArrowLeft className="size-4" aria-hidden />
      Back to the appointment
    </Link>
  );
  if (!result?.ok) {
    return (
      <div className="space-y-6">
        {back}
        <PageHeader title="Invoice" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load this invoice</AlertTitle>
          <AlertDescription>Open it again from your appointment.</AlertDescription>
        </Alert>
      </div>
    );
  }
  const inv = result.body.data;
  const a = inv.appointment;
  const tz = a.clinic?.timezone ?? "Asia/Colombo";
  const money = (n: number) => formatMoneyIn(n, inv.currency);

  return (
    <div className="space-y-6">
      {back}
      <article aria-labelledby="inv-title" className="mx-auto max-w-2xl space-y-6 rounded-2xl border bg-card p-4 sm:p-8 print:max-w-none print:rounded-none print:border-0 print:p-0">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b pb-5">
          <div className="min-w-0">
            <LogoMark className="mb-3 h-8 w-auto" />
            <p className="font-semibold break-words">{inv.clinic?.name}</p>
            {inv.clinic?.address && <p className="text-sm break-words text-muted-foreground">{inv.clinic.address}</p>}
            <p className="text-sm text-muted-foreground tabular">{[inv.clinic?.phone, inv.clinic?.email].filter(Boolean).join(" · ")}</p>
          </div>
          <div className="text-right">
            <h1 id="inv-title" className="text-2xl leading-tight font-bold tracking-[-0.02em]">
              Invoice
            </h1>
            <p className="font-mono text-sm">{inv.number}</p>
            <p className="text-sm text-muted-foreground tabular">Issued {formatDayIn(inv.issuedAt, tz)}</p>
          </div>
        </header>

        <div className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_auto]">
          <dl className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted-foreground">Patient</dt>
            <dd className="font-medium break-words">{inv.patient.name}</dd>
            <dt className="text-muted-foreground">Patient ID</dt>
            <dd className="font-mono">{inv.patient.patientId ?? "-"}</dd>
            <dt className="text-muted-foreground">Appointment</dt>
            <dd className="tabular">{formatDateTimeIn(a.startsAt, tz)}</dd>
            <dt className="text-muted-foreground">Doctor</dt>
            <dd>{a.doctor?.name ?? "-"}</dd>
            <dt className="text-muted-foreground">Visit</dt>
            <dd>{a.consultationType === "online" ? "Video call" : "At the clinic"}</dd>
            <dt className="text-muted-foreground">Reference</dt>
            <dd className="font-mono">{a.reference ?? "-"}</dd>
          </dl>
          <div className="flex flex-col items-center gap-1 justify-self-center sm:justify-self-end">
            <QrImage svg={inv.qr.svg} label={`QR code for booking ${a.reference ?? ""}`.trim()} className="w-36 border" />
            <p className="text-xs text-muted-foreground">Show at the clinic desk</p>
          </div>
        </div>

        <table className="w-full text-sm">
          <caption className="sr-only">Charges</caption>
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              <th scope="col" className="py-2 font-medium">
                Description
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {inv.lines.map((l, i) => (
              <tr key={i} className="border-b">
                <td className="py-2.5">{l.description}</td>
                <td className="py-2.5 text-right tabular">{money(l.amount)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className="pt-3 text-left font-semibold">
                Total
              </th>
              <td className="pt-3 text-right font-semibold tabular">{money(inv.total)}</td>
            </tr>
            {inv.payments.map((p) => (
              <tr key={p.id} className="text-muted-foreground">
                <th scope="row" className="pt-1 text-left font-normal">
                  Paid · {METHOD[p.method] ?? p.method}
                  {p.paidAt && <span className="tabular"> · {formatDayIn(p.paidAt, tz)}</span>}
                </th>
                <td className="pt-1 text-right tabular">-{money(p.amount)}</td>
              </tr>
            ))}
            <tr>
              <th scope="row" className="pt-2 text-left font-semibold">
                {inv.due > 0 ? "To pay at the clinic" : "Balance"}
              </th>
              <td className="pt-2 text-right text-lg font-bold tabular">{money(inv.due)}</td>
            </tr>
          </tfoot>
        </table>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <StatusBadge status={inv.due > 0 ? "pending" : "confirmed"}>{inv.total === 0 ? "No charge" : inv.due > 0 ? "Not paid yet" : "Paid in full"}</StatusBadge>
          <p className="text-xs text-muted-foreground">Questions about this invoice? Contact {inv.clinic?.name ?? "the clinic"}.</p>
        </div>
      </article>
      <div className="mx-auto flex max-w-2xl justify-end print:hidden">
        <PrintButton label="Print invoice" />
      </div>
    </div>
  );
}
