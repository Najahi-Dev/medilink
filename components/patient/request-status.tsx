import { StatusBadge } from "@/components/status-badge";
import { REQUEST_STATUS, type TicketRow } from "./types";

/** A support request's status in the patient's words (colour + icon + text). */
export function RequestStatus({ status }: { status: TicketRow["status"] }) {
  const map: Record<TicketRow["status"], React.ComponentProps<typeof StatusBadge>["status"]> = {
    open: "pending",
    in_progress: "confirmed",
    waiting: "pending",
    resolved: "completed",
    closed: "booked",
  };
  return <StatusBadge status={map[status]}>{REQUEST_STATUS[status]}</StatusBadge>;
}
