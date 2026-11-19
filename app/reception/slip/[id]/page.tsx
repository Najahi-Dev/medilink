import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CircleAlert } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { PageHeader } from "@/components/page-parts";
import { QrImage } from "@/components/qr-image";
import { PrintButton } from "@/components/reception/print-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { formatMoneyIn } from "@/lib/format";
import { formatDateTimeIn, formatTimeIn } from "@/lib/format-zoned";

export const metadata: Metadata = { title: "Appointment slip - MediLink" };

// Printable appointment slip (RC-4, RC-5): the browser's print, with the app shell hidden.
// GET /appointments/:id/print-slip.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

type Slip = {
  _id: string;
  bookingReference?: string;
  startsAt: string;
  endsAt?: string;
  status: string;
  consultationType: "in_person" | "online";
  reason?: string;
  patientId: { name: string; patientId?: string } | null;
  doctorId: { userId?: { name: string } } | null;
  clinicId: { name: string; address?: string; phone?: string; timezone?: string } | null;
  serviceId: { name: string; price?: number } | null;
  qr?: { code: string; url: string; svg: string };
};

export default async function SlipPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("reception");
  const { id } = await params;
  const result = /^[a-f0-9]{24}$/i.test(id) ? await apiGet<Slip>(`appointments/${id}/print-slip`) : null;
  const back = (
    <Link href="/reception" className="inline-flex h-12 items-center gap-1.5 rounded-lg text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring print:hidden pointer-fine:h-9">
      <ArrowLeft className="size-4" aria-hidden />
      Today
    </Link>
  );
  if (!result?.ok) {
    return (
      <div className="space-y-6">
        {back}
        <PageHeader title="Appointment slip" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t find this appointment</AlertTitle>
          <AlertDescription>{result?.body.message || "Open it again from Today or Appointments."}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const a = result.body.data;
  const tz = a.clinicId?.timezone ?? "Asia/Colombo";
  const rows: [string, React.ReactNode][] = [
    ["Patient", a.patientId?.name ?? "-"],
    ["Patient ID", a.patientId?.patientId ? <span key="pid" className="font-mono">{a.patientId.patientId}</span> : "-"],
    ["Date and time", <span key="when" className="tabular">{formatDateTimeIn(a.startsAt, tz)}{a.endsAt && ` to ${formatTimeIn(a.endsAt, tz)}`}</span>],
    ["Doctor", a.doctorId?.userId?.name ?? "-"],
    ["Service", a.serviceId ? `${a.serviceId.name}${a.serviceId.price ? ` · ${formatMoneyIn(a.serviceId.price, "LKR")}` : ""}` : "Consultation"],
    ["Visit", a.consultationType === "online" ? "Video visit" : "In person"],
    ["Reference", a.bookingReference ? <span key="ref" className="font-mono">{a.bookingReference.slice(0, 8).toUpperCase()}</span> : "-"],
  ];

  return (
    <div className="space-y-6">
      {back}
      <article aria-labelledby="slip-title" className="mx-auto max-w-xl rounded-2xl border bg-card p-6 print:max-w-none print:rounded-none print:border-0 print:p-0">
        <header className="flex items-start justify-between gap-4 border-b pb-4">
          <div className="min-w-0">
            <h1 id="slip-title" className="text-2xl leading-tight font-bold tracking-[-0.02em]">
              Appointment slip
            </h1>
            <p className="mt-1 font-semibold break-words">{a.clinicId?.name}</p>
            {a.clinicId?.address && <p className="text-sm break-words text-muted-foreground">{a.clinicId.address}</p>}
            {a.clinicId?.phone && <p className="text-sm text-muted-foreground tabular">{a.clinicId.phone}</p>}
          </div>
          <LogoMark className="size-10 shrink-0" />
        </header>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
          <dl className="divide-y">
            {rows.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[8rem_minmax(0,1fr)] gap-3 py-2.5">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="min-w-0 font-medium break-words">{value}</dd>
              </div>
            ))}
          </dl>
          {a.qr && (
            <div className="flex flex-col items-center gap-1 pt-2">
              <QrImage svg={a.qr.svg} label="Appointment QR code" className="w-32 border" />
              <p className="text-xs text-muted-foreground">Scan at the desk</p>
            </div>
          )}
        </div>
        <p className="mt-4 border-t pt-4 text-sm text-muted-foreground">Please arrive 10 minutes early and bring your Patient ID or NIC. To change or cancel, call the clinic or use the MediLink app.</p>
      </article>
      <div className="mx-auto flex max-w-xl justify-end">
        <PrintButton />
      </div>
    </div>
  );
}
