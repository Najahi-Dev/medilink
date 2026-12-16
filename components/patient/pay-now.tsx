"use client";

import { useState } from "react";
import { CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatMoneyIn } from "@/lib/format";

// Pay online with PayHere (PT-4): the server prepares a signed checkout (POST
// /payments/payhere/checkout) and the browser posts it to PayHere. Only PayHere's server-to-server
// notify marks the payment paid; the return page just shows what the server knows.

const UNAVAILABLE = ["PAYMENTS_NOT_CONFIGURED", "PAYMENTS_DISABLED"];

export function paymentErrorMessage(err: unknown): string {
  if (err instanceof ApiError && UNAVAILABLE.includes(err.code)) {
    return "Online payment isn't available right now. You can pay at the clinic.";
  }
  if (err instanceof ApiError && err.code === "ALREADY_PAID") {
    return "This appointment is already paid.";
  }
  if (err instanceof ApiError) return err.message;
  return "We couldn't reach MediLink. Check your connection and try again.";
}

/** Request signed PayHere fields for an appointment and submit the checkout form to PayHere. */
export async function submitPayhereCheckout(appointmentId: string): Promise<void> {
  const r = await apiFetch<{ data: { checkoutUrl: string; fields: Record<string, string> } }>("/api/v1/payments/payhere/checkout", {
    method: "POST",
    json: { appointmentId },
  });
  const form = document.createElement("form");
  form.method = "POST";
  form.action = r.data.checkoutUrl;
  for (const [name, value] of Object.entries(r.data.fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}

export function PayNowButton({ appointmentId, amount, className }: { appointmentId: string; amount: number; className?: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pay = async () => {
    setPending(true);
    setError(null);
    try {
      await submitPayhereCheckout(appointmentId);
    } catch (err) {
      setError(paymentErrorMessage(err));
      setPending(false);
    }
  };
  return (
    <div className="space-y-2">
      <Button onClick={pay} disabled={pending} className={className}>
        {pending ? <Loader size="sm" label="Opening PayHere" className="text-current" /> : <CreditCard aria-hidden />}
        Pay {formatMoneyIn(amount, "LKR")} online
      </Button>
      {error && (
        <p role="alert" className="text-sm text-status-canc-fg">
          {error}
        </p>
      )}
    </div>
  );
}
