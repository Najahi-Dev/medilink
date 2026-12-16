import type { Metadata } from "next";
import Link from "next/link";
import { CircleAlert, CircleCheck, Clock } from "lucide-react";
import { cn } from "cn";
import { SandboxConfirmButton } from "@/components/patient/sandbox-confirm";
import { AutoRefresh } from "@/components/reception/board-controls";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { formatMoneyIn } from "@/lib/format";
import { param, type SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Payment - MediLink" };

// Back from PayHere (PT-4). PayHere adds ?order_id=. The page only shows what our server knows: the
// payment is marked paid by PayHere's server-to-server notify, which can arrive a few seconds
// later, so a pending payment refreshes itself. GET /patient/payments/:reference.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

type Payment = { id: string; reference?: string; appointmentId: string; amount: number; currency: string; status: "pending" | "paid" | "failed" | "refunded"; sandboxDev?: boolean };

export default async function PaymentReturnPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole("patient");
  const ref = param(await searchParams, "order_id");
  const result = ref && /^[a-zA-Z0-9_-]{1,64}$/.test(ref) ? await apiGet<Payment>(`patient/payments/${ref}`) : null;
  const p = result?.ok ? result.body.data : null;
  const state = !p ? "unknown" : p.status;
  const Icon = state === "paid" ? CircleCheck : state === "pending" ? Clock : CircleAlert;
  return (
    <div className="mx-auto max-w-xl space-y-6 py-6 text-center">
      {state === "pending" && <AutoRefresh everyMs={4000} />}
      <Icon className={cn("mx-auto size-14", state === "paid" ? "text-status-avail-fg" : state === "pending" ? "text-status-pend-fg" : "text-status-canc-fg")} aria-hidden />
      <div role="status">
        <h1 className="text-2xl leading-tight font-bold tracking-[-0.02em] sm:text-[1.75rem]">
          {state === "paid" ? "Payment received" : state === "pending" ? "Confirming your payment" : state === "unknown" ? "We couldn't find this payment" : "Payment didn't go through"}
        </h1>
        <p className="mt-1 text-muted-foreground">
          {state === "paid" && p ? (
            <>
              Thank you. <span className="tabular">{formatMoneyIn(p.amount, p.currency)}</span> is paid and your appointment is confirmed with your doctor.
            </>
          ) : state === "pending" ? (
            "PayHere is telling us the result. This page updates by itself in a few seconds."
          ) : state === "unknown" ? (
            "If money left your account, it will show on your appointment soon. Otherwise, you can pay at the clinic."
          ) : (
            "No money was taken. You can try again from your appointment, or pay at the clinic."
          )}
        </p>
      </div>
      {state === "pending" && p?.sandboxDev && ref && <SandboxConfirmButton reference={ref} />}
      <div className="grid gap-2 sm:grid-cols-2">
        {p && (
          <Link href={`/patient/appointments/${p.appointmentId}`} className={cn(buttonVariants({ size: "lg" }), "w-full")}>
            View appointment
          </Link>
        )}
        <Link href="/patient" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-full", !p && "sm:col-span-2")}>
          Back to home
        </Link>
      </div>
    </div>
  );
}
