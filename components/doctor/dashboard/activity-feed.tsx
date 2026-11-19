"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  CalendarX,
  ChevronRight,
} from "lucide-react";
import { cn } from "cn";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatDateTime } from "@/lib/format";

export type DoctorActivity = {
  _id: string;
  type: string;
  title: string;
  body: string;
  createdAt: string;
  readAt?: string | null;
  data?: { appointmentId?: string };
};

const meta = (type: string) => {
  if (type.includes("rescheduled")) {
    return { icon: CalendarClock, className: "bg-status-pend-bg text-status-pend-fg", label: "Changed" };
  }
  if (type.includes("cancelled") || type.includes("schedule_conflict")) {
    return { icon: CalendarX, className: "bg-status-canc-bg text-status-canc-fg", label: "Cancelled" };
  }
  if (type.includes("confirmed") || type.includes("completed")) {
    return { icon: CalendarCheck, className: "bg-status-conf-bg text-status-conf-fg", label: "Confirmed" };
  }
  if (type.includes("booked") || type.includes("booking")) {
    return { icon: CalendarPlus, className: "bg-brand-soft text-primary", label: "New booking" };
  }
  return { icon: Bell, className: "bg-muted text-muted-foreground", label: "Update" };
};

export function ActivityFeed({ items }: { items: DoctorActivity[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const openItem = async (item: DoctorActivity) => {
    setError(null);
    try {
      if (!item.readAt) {
        await apiFetch(`/api/v1/notifications/${item._id}/read`, { method: "PATCH" });
      }
      router.push(
        item.data?.appointmentId
          ? `/doctor/appointments/${item.data.appointmentId}`
          : "/doctor/appointments",
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't open this activity.");
    }
  };

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-sm" aria-labelledby="activity-title">
      <h2 id="activity-title" className="text-base font-semibold">Recent activity</h2>
      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-status-canc-bg px-3 py-2 text-sm text-status-canc-fg">
          {error}
        </p>
      )}
      <ul className="mt-3 space-y-1">
        {items.map((item) => {
          const { icon: Icon, className, label } = meta(item.type);
          return (
            <li key={item._id}>
              <button
                type="button"
                onClick={() => void openItem(item)}
                className="-mx-2 flex w-[calc(100%+1rem)] min-h-12 gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", className)} aria-hidden>
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="sr-only">{label}: </span>
                  <span className="font-semibold">{item.title}</span>
                  <span className="mt-0.5 block break-words text-muted-foreground">{item.body}</span>
                  <span className="mt-1 block text-xs text-muted-foreground tabular">{formatDateTime(item.createdAt)}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 self-center text-muted-foreground" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
