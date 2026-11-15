import { cva } from "class-variance-authority";
import { Ban, CheckCheck, CircleCheck, Circle, Clock, CircleX, Video } from "lucide-react";
import { cn } from "cn";

export type AppointmentStatus =
  | "available"
  | "confirmed"
  | "pending"
  | "cancelled"
  | "booked"
  | "video"
  | "completed";

// Each status pairs colour with a second cue (icon, border style, strikethrough)
// so it stays distinguishable for colour-blind users (spec §2.2).
const statusBadgeVariants = cva(
  "tabular inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-[0.02em] whitespace-nowrap [&_svg]:size-3.5 [&_svg]:shrink-0",
  {
    variants: {
      status: {
        available: "border-status-avail-border bg-status-avail-bg text-status-avail-fg",
        confirmed: "border-2 border-status-conf-border bg-status-conf-bg text-status-conf-fg",
        pending: "border-dashed border-status-pend-border bg-status-pend-bg text-status-pend-fg",
        cancelled:
          "border-status-canc-border bg-status-canc-bg text-status-canc-fg [&>span]:line-through",
        booked: "border-status-booked-border bg-status-booked-bg text-status-booked-fg",
        video: "border-status-video-border bg-status-video-bg text-status-video-fg",
        completed: "border-status-booked-border bg-status-booked-bg text-foreground",
      },
    },
  },
);

const meta: Record<AppointmentStatus, { label: string; icon: typeof Circle }> = {
  available: { label: "Available", icon: Circle },
  confirmed: { label: "Confirmed", icon: CircleCheck },
  pending: { label: "Pending", icon: Clock },
  cancelled: { label: "Cancelled", icon: CircleX },
  booked: { label: "Booked", icon: Ban },
  video: { label: "Video visit", icon: Video },
  completed: { label: "Completed", icon: CheckCheck },
};

export function StatusBadge({
  status,
  children,
  className,
}: {
  status: AppointmentStatus;
  children?: React.ReactNode;
  className?: string;
}) {
  const { label, icon: Icon } = meta[status];
  return (
    <span className={cn(statusBadgeVariants({ status }), className)}>
      <Icon aria-hidden />
      <span>{children ?? label}</span>
    </span>
  );
}
