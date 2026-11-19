import { CircleCheck, Clock, Undo2 } from "lucide-react";
import { cn } from "cn";
import { formatMoneyIn } from "@/lib/format";
import { PAYMENT_LABEL, PAYMENT_METHOD_LABEL, type AppointmentPayment, type PaymentState } from "./types";

// Payment state pill for appointment lists. Same tokens and second cues as <StatusBadge>:
// paid = check + solid 2 px border, not paid = clock + dashed border, refunded = undo arrow.
const STYLE: Record<PaymentState, { className: string; icon: typeof Clock }> = {
  paid: { className: "border-2 border-status-conf-border bg-status-conf-bg text-status-conf-fg", icon: CircleCheck },
  unpaid: { className: "border-dashed border-status-pend-border bg-status-pend-bg text-status-pend-fg", icon: Clock },
  refunded: { className: "border-status-booked-border bg-status-booked-bg text-status-booked-fg", icon: Undo2 },
};

export function PaymentBadge({ payment, className }: { payment: AppointmentPayment; className?: string }) {
  const { className: tone, icon: Icon } = STYLE[payment.status];
  const detail =
    payment.status !== "unpaid" && payment.amount != null
      ? [payment.currency ? formatMoneyIn(payment.amount, payment.currency) : null, payment.method ? PAYMENT_METHOD_LABEL[payment.method] : null].filter(Boolean).join(" · ")
      : null;
  return (
    <span className={cn("inline-flex flex-col items-start gap-0.5", className)}>
      <span className={cn("tabular inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-[0.02em] whitespace-nowrap", tone)}>
        <Icon className="size-3.5 shrink-0" aria-hidden />
        {PAYMENT_LABEL[payment.status]}
      </span>
      {detail && <span className="text-xs text-muted-foreground tabular whitespace-nowrap">{detail}</span>}
    </span>
  );
}
