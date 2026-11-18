import { Check, Star, Video } from "lucide-react";
import { cn } from "cn";
import { doctor } from "@/lib/clinic-data";
import { formatCount, formatMinutes, formatMonth, formatShortDate, formatWeekday } from "@/lib/format";

// A still picture of the real booking screen (time step) for the landing hero. Built from the same
// tokens as the slot picker, so it stays true when the theme changes. Not interactive: the whole
// thing is one labelled image for screen readers.

// Fixed dates: this is an illustration, it must not depend on the current time (Cache Components).
const DAYS = [5, 6, 7, 8, 9].map((d) => new Date(2026, 0, d));
const SELECTED_DAY = 1;
const SLOTS: { minutes: number; state: "open" | "booked" | "selected" }[] = [
  { minutes: 8 * 60, state: "booked" },
  { minutes: 8 * 60 + 30, state: "open" },
  { minutes: 9 * 60, state: "selected" },
  { minutes: 9 * 60 + 30, state: "open" },
  { minutes: 10 * 60, state: "open" },
  { minutes: 10 * 60 + 30, state: "booked" },
];

export function BookingPreview({ className }: { className?: string }) {
  const initials = doctor.name.replace("Dr. ", "").split(" ").map((part) => part[0]).join("");
  return (
    <div
      role="img"
      aria-label={`The MediLink booking screen: choosing a 9:00 video visit with ${doctor.name}`}
      className={cn("rounded-2xl border bg-card p-4 shadow-sm sm:p-5", className)}
    >
      <div aria-hidden className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="relative flex size-14 shrink-0 items-center justify-center rounded-xl bg-brand-soft font-heading text-lg font-bold text-primary">
            {initials}
            <span className="absolute -right-0.5 -bottom-0.5 size-3.5 rounded-full border-2 border-card bg-available" />
          </div>
          <div className="min-w-0">
            <p className="truncate font-heading text-base font-semibold tracking-[-0.01em]">
              {doctor.name}, <span className="font-sans text-sm font-normal text-muted-foreground">{doctor.credentials}</span>
            </p>
            <p className="text-sm text-muted-foreground">
              {doctor.specialty} • <span className="tabular">{doctor.yearsExperience}</span> years
            </p>
            <p className="flex items-center gap-1 text-xs font-semibold tracking-[0.02em] tabular">
              <Star className="size-3.5 fill-current text-status-pend-fg" />
              {doctor.rating.toFixed(1)} <span className="font-normal text-muted-foreground">({formatCount(doctor.reviews)})</span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-5 gap-1.5">
          {DAYS.map((day, index) => (
            <div
              key={day.getDate()}
              className={cn(
                "flex flex-col items-center rounded-lg border py-2 tabular",
                index === SELECTED_DAY ? "border-2 border-primary bg-primary text-primary-foreground" : "border-border-strong bg-card",
              )}
            >
              <span className="text-xs font-semibold tracking-[0.02em]">{formatWeekday(day)}</span>
              <span className="font-heading text-lg leading-tight font-bold">{day.getDate()}</span>
              <span className={cn("text-xs", index === SELECTED_DAY ? "text-primary-foreground" : "text-muted-foreground")}>{formatMonth(day)}</span>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <p className="flex items-center justify-between text-sm font-semibold">
            Morning <span className="text-xs font-semibold tracking-[0.02em] text-muted-foreground tabular">4 open</span>
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {SLOTS.map(({ minutes, state }) => (
              <div
                key={minutes}
                className={cn(
                  "flex h-10 items-center justify-center gap-1 rounded-lg border text-sm font-medium tracking-[0.005em] tabular",
                  state === "open" && "border-border-strong bg-card",
                  state === "booked" && "border-status-booked-border bg-status-booked-bg text-status-booked-fg line-through",
                  state === "selected" && "border-2 border-primary bg-primary text-primary-foreground",
                )}
              >
                {state === "selected" && <Check className="size-3.5" />}
                {formatMinutes(minutes)}
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-subtle p-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs font-semibold tracking-[0.02em] text-status-video-fg">
              <Video className="size-3.5" /> Video visit
            </p>
            <p className="truncate text-sm font-medium tabular">
              {formatShortDate(DAYS[SELECTED_DAY])} · {formatMinutes(9 * 60)}
            </p>
          </div>
          <span className="inline-flex h-10 shrink-0 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">Continue</span>
        </div>
      </div>
    </div>
  );
}
