import { StatusBadge } from "@/components/status-badge";

// Backend appointment statuses → the shared status badge (colour + icon + text, UI rules §2.2).

export type VisitStatus = "pending" | "confirmed" | "arrived" | "in_progress" | "completed" | "cancelled" | "no_show" | "rescheduled";

const BADGE: Record<VisitStatus, { status: React.ComponentProps<typeof StatusBadge>["status"]; label: string }> = {
  pending: { status: "pending", label: "Waiting to confirm" },
  confirmed: { status: "confirmed", label: "Confirmed" },
  arrived: { status: "available", label: "Arrived" },
  in_progress: { status: "available", label: "In consultation" },
  completed: { status: "completed", label: "Completed" },
  cancelled: { status: "cancelled", label: "Cancelled" },
  no_show: { status: "cancelled", label: "No-show" },
  rescheduled: { status: "booked", label: "Rescheduled" },
};

export const visitStatusLabel = (status: VisitStatus) => BADGE[status]?.label ?? status;

export function VisitStatusBadge({ status }: { status: VisitStatus }) {
  const badge = BADGE[status] ?? BADGE.pending;
  return <StatusBadge status={badge.status}>{badge.label}</StatusBadge>;
}
