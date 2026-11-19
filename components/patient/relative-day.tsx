"use client";

import { cn } from "cn";
import { dayKeyIn } from "@/lib/format-zoned";
import { useNow } from "@/lib/use-now";

// "Today" / "Tomorrow" / "In 3 days" for an upcoming appointment, from the browser's clock in the
// clinic's time zone. Renders nothing on the server (useNow is null there), so no hydration drift.

export function RelativeDay({ startsAt, timeZone, className }: { startsAt: string; timeZone: string; className?: string }) {
  const now = useNow();
  if (now === null) return null;
  const days = Math.round((Date.parse(`${dayKeyIn(startsAt, timeZone)}T00:00:00Z`) - Date.parse(`${dayKeyIn(new Date(now), timeZone)}T00:00:00Z`)) / 86_400_000);
  if (days < 0 || days > 6) return null;
  const label = days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`;
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold tracking-[0.02em]", days === 0 ? "bg-primary text-primary-foreground" : "bg-brand-soft text-primary-strong", className)}>
      {label}
    </span>
  );
}
