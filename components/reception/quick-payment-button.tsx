"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Banknote, CreditCard } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { FormMessage } from "@/components/auth/form-message";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatMoneyIn } from "@/lib/format";

// Quick desk payment action on the Reception day board so unpaid patients can be settled and
// released into the doctor's queue without leaving Today.

export function QuickPaymentButton({
  appointmentId,
  patientName,
  serviceName,
  amount,
}: {
  appointmentId: string;
  patientName: string;
  serviceName: string;
  amount: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState<"cash" | "card">("cash");
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async () => {
    setPending(true);
    setError(null);
    try {
      await apiFetch("/api/v1/payments", {
        method: "POST",
        json: {
          appointmentId,
          amount,
          method,
          ...(reference.trim() && { reference: reference.trim() }),
        },
      });
      toast.success("Payment recorded", {
        description: `${patientName} · ${formatMoneyIn(amount, "LKR")} by ${method}. Now visible to the doctor.`,
      });
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <Button
        size="sm"
        className="h-12 pointer-fine:h-9"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        aria-label={`Take payment from ${patientName}`}
      >
        <Banknote aria-hidden />
        Take payment
      </Button>
      <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Take payment</DialogTitle>
            <DialogDescription>
              {patientName} · {serviceName}:{" "}
              <span className="font-semibold text-foreground tabular">{formatMoneyIn(amount, "LKR")}</span>
            </DialogDescription>
          </DialogHeader>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Paid by</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["cash", "card"] as const).map((v) => (
                <label
                  key={v}
                  className={cn(
                    "flex h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border text-sm font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                    method === v ? "border-2 border-primary bg-brand-soft text-primary" : "border-border-strong bg-card hover:bg-accent",
                  )}
                >
                  <input
                    type="radio"
                    name={`quick-pay-${appointmentId}`}
                    className="sr-only"
                    checked={method === v}
                    onChange={() => setMethod(v)}
                  />
                  {v === "cash" ? <Banknote className="size-4" aria-hidden /> : <CreditCard className="size-4" aria-hidden />}
                  {v === "cash" ? "Cash" : "Card"}
                </label>
              ))}
            </div>
          </fieldset>
          {method === "card" && (
            <div className="space-y-2">
              <Label htmlFor={`quick-pay-ref-${appointmentId}`}>
                Card receipt number <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id={`quick-pay-ref-${appointmentId}`}
                value={reference}
                maxLength={200}
                onChange={(e) => setReference(e.currentTarget.value)}
                autoComplete="off"
              />
            </div>
          )}
          <FormMessage id={`quick-pay-${appointmentId}-message`} error={error} />
          <DialogFooter>
            <Button variant="outline" size="lg" onClick={() => setOpen(false)} disabled={pending}>
              Not now
            </Button>
            <Button size="lg" onClick={submit} disabled={pending}>
              {pending && <Loader size="sm" label="Saving" className="text-current" />}
              Record payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
