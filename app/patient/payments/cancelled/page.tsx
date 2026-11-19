import type { Metadata } from "next";
import Link from "next/link";
import { CircleX } from "lucide-react";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { param, type SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Payment cancelled - MediLink" };

// PayHere cancel_url (PT-4): the patient left PayHere without paying. Nothing was taken.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function PaymentCancelledPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole("patient");
  const ref = param(await searchParams, "order_id");
  const result = ref && /^[a-zA-Z0-9_-]{1,64}$/.test(ref) ? await apiGet<{ appointmentId: string }>(`patient/payments/${ref}`) : null;
  const appointmentId = result?.ok ? result.body.data.appointmentId : null;
  return (
    <div className="mx-auto max-w-xl space-y-6 py-6 text-center">
      <CircleX className="mx-auto size-14 text-muted-foreground" aria-hidden />
      <div>
        <h1 className="text-2xl leading-tight font-bold tracking-[-0.02em] sm:text-[1.75rem]">Payment cancelled</h1>
        <p className="mt-1 text-muted-foreground">No money was taken. Your appointment is still booked; you can pay online later or at the clinic.</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {appointmentId && (
          <Link href={`/patient/appointments/${appointmentId}`} className={cn(buttonVariants({ size: "lg" }), "w-full")}>
            View appointment
          </Link>
        )}
        <Link href="/patient" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-full", !appointmentId && "sm:col-span-2")}>
          Back to home
        </Link>
      </div>
    </div>
  );
}
