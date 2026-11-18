import { ArrowDown, ArrowUp, CircleAlert, Minus } from "lucide-react";
import { cn } from "cn";
import { StatusBadge } from "@/components/status-badge";
import { PRIORITY_LABEL, STATUS_LABEL, type TicketPriority, type TicketStatus } from "./types";

// Request status and priority: colour + icon + text (UI rules §2.2). Calm tones; "urgent" uses the
// pending (amber) tokens with a filled border, never alarm red.

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const map: Record<TicketStatus, React.ComponentProps<typeof StatusBadge>["status"]> = {
    open: "pending",
    in_progress: "confirmed",
    waiting: "pending",
    resolved: "completed",
    closed: "booked",
  };
  return <StatusBadge status={map[status]}>{STATUS_LABEL[status]}</StatusBadge>;
}

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  const Icon = priority === "urgent" ? CircleAlert : priority === "high" ? ArrowUp : priority === "low" ? ArrowDown : Minus;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-[0.02em] whitespace-nowrap",
        priority === "urgent" && "border-2 border-status-pend-border bg-status-pend-bg text-status-pend-fg",
        priority === "high" && "border-status-pend-border text-status-pend-fg",
        priority === "normal" && "border-border text-muted-foreground",
        priority === "low" && "border-dashed border-border text-muted-foreground",
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {PRIORITY_LABEL[priority]}
    </span>
  );
}
