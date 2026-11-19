import { QrCode, Smartphone } from "lucide-react";
import { PageHeader } from "@/components/page-parts";
import { requireRole } from "@/lib/auth/session";
import type { Role } from "@/lib/types";
import { ScanLookup } from "./scan-lookup";

/** "Scan a booking" page for staff: desk scanner box, plus how phone scanning works. */
export async function ScanIndex({ base, role, title, purpose }: { base: string; role: Role; title: string; purpose: string }) {
  await requireRole(role);
  return (
    <div className="space-y-6">
      <PageHeader title={title} description={purpose} />
      <section className="max-w-2xl rounded-2xl border bg-card p-4 sm:p-6">
        <ScanLookup base={base} autoFocus />
      </section>
      <ul className="max-w-2xl space-y-2 text-sm text-muted-foreground">
        <li className="flex items-start gap-2">
          <QrCode className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
          With a desk scanner: click the box above, then scan. It opens the booking by itself.
        </li>
        <li className="flex items-start gap-2">
          <Smartphone className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
          With a phone or tablet: point the camera at the QR. It opens here when you&apos;re signed in to MediLink.
        </li>
      </ul>
    </div>
  );
}
