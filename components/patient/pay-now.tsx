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

export function PayNowButton({ appointmentId, amount, className }: { appointmentId: string; amount: number; className?: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pay = async () => {
    setPending(true);
    setError(null);
    try {
      const r = await apiFetch<{ data: { checkoutUrl: string; fields: Record<string, string> } }>("/api/v1/payments/payhere/checkout", { method: "POST", json: { appointmentId } });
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
    } catch (err) {
      setError(
        err instanceof ApiError && UNAVAILABLE.includes(err.code)
          ? "Online payment isn't available right now. You can pay at the clinic."
          : err instanceof ApiError && err.code === "ALREADY_PAID"
            ? "This appointment is already paid."
            : err instanceof ApiError
              ? err.message
              : "We couldn't reach MediLink. Check your connection and try again.",
      );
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
