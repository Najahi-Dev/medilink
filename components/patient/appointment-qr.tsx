"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FileText, QrCode } from "lucide-react";
import { cn } from "cn";
import { QrImage } from "@/components/qr-image";
import { buttonVariants } from "@/components/ui/button";
import { apiFetch } from "@/lib/api/client";

// "Show this at the clinic" (patient): the appointment QR. Reception scans it to check you in and
// see your booking; your doctor scans it to see your past visit notes. Also links the invoice.
// GET /patient/appointments/:id/qr (the code is created on first use).

type Qr = { code: string; url: string; svg: string };

export function AppointmentQr({ appointmentId, reference, initial, className, stacked = false }: { appointmentId: string; reference: string | null; initial?: Qr | null; className?: string; stacked?: boolean }) {
  const [qr, setQr] = useState<Qr | null>(initial ?? null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (initial) return;
    let live = true;
    apiFetch<{ data: Qr }>(`/api/v1/patient/appointments/${appointmentId}/qr`)
      .then((r) => live && setQr(r.data))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [appointmentId, initial]);

  return (
    <section aria-labelledby={`qr-${appointmentId}`} className={cn("rounded-2xl border bg-card p-4 sm:p-5", className)}>
      <h2 id={`qr-${appointmentId}`} className="flex items-center gap-2 font-semibold">
        <QrCode className="size-5 text-brand" aria-hidden />
        Show this at the clinic
      </h2>
      <div className={cn("mt-3 flex flex-col items-center gap-4", !stacked && "sm:flex-row sm:items-start")}>
        {qr ? (
          <QrImage svg={qr.svg} label={`QR code for booking ${reference ?? ""}`.trim()} className="w-44 shrink-0" />
        ) : failed ? (
          <p className="text-sm text-muted-foreground">We couldn&apos;t load the QR code. Give the desk your booking reference instead.</p>
        ) : (
          <div className="size-44 shrink-0 animate-pulse rounded-xl bg-muted" aria-hidden />
        )}
        <div className={cn("min-w-0 space-y-2 text-sm", stacked && "w-full")}>
          <p className="max-w-[40ch] text-muted-foreground">Reception scans it to check you in. Your doctor scans it to see your past visit notes.</p>
          {reference && (
            <p>
              Booking reference <span className="font-mono font-semibold">{reference}</span>
            </p>
          )}
          <Link href={`/patient/appointments/${appointmentId}/invoice`} className={buttonVariants({ variant: "outline" })}>
            <FileText aria-hidden />
            View or print invoice
          </Link>
        </div>
      </div>
    </section>
  );
}
