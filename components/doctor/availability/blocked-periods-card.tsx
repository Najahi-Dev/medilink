"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck2, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatCount, formatDayKey, formatDayKeyLong } from "@/lib/format";
import type { BlockedPeriod } from "./weekly-schedule";

const pad = (n: number) => String(n).padStart(2, "0");
const dateKey = (date: Date) =>
  `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
const keyFromIso = (iso: string) => iso.slice(0, 10);

const inPeriod = (key: string, block: BlockedPeriod) => {
  const end = new Date(block.endAt);
  end.setTime(end.getTime() - 1);
  return key >= keyFromIso(block.startAt) && key <= keyFromIso(end.toISOString());
};

const rangeLabel = (block: BlockedPeriod) => {
  const start = keyFromIso(block.startAt);
  const endDate = new Date(block.endAt);
  endDate.setTime(endDate.getTime() - 1);
  const end = keyFromIso(endDate.toISOString());
  return start === end ? formatDayKey(start) : `${formatDayKey(start)} - ${formatDayKey(end)}`;
};

export function BlockedPeriodsCard({ initial, today }: { initial: BlockedPeriod[]; today: string }) {
  const router = useRouter();
  const [blocks, setBlocks] = useState(initial);
  const first = initial.length ? keyFromIso(initial[0].startAt) : today;
  const [month, setMonth] = useState(() => new Date(`${first.slice(0, 7)}-01T00:00:00Z`));
  const [selected, setSelected] = useState(first);

  const upcoming = blocks;
  const hit = upcoming.find((block) => inPeriod(selected, block)) ?? null;

  const calendarDays = useMemo(() => {
    const year = month.getUTCFullYear();
    const monthIndex = month.getUTCMonth();
    const firstDay = new Date(Date.UTC(year, monthIndex, 1));
    const start = new Date(firstDay);
    start.setUTCDate(start.getUTCDate() - ((firstDay.getUTCDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start);
      date.setUTCDate(start.getUTCDate() + index);
      return date;
    });
  }, [month]);

  const moveMonth = (offset: number) =>
    setMonth((current) => new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + offset, 1)));

  const remove = async (block: BlockedPeriod) => {
    try {
      await apiFetch(`/api/v1/availability/time-off/mine/${block.id}`, { method: "DELETE" });
      setBlocks((current) => current.filter((item) => item.id !== block.id));
      toast.success("Block removed", { description: "Slots are bookable again." });
      router.refresh();
    } catch (err) {
      throw err instanceof ApiError ? err : new ApiError(0, "UNKNOWN", "We couldn't remove the block. Please try again.");
    }
  };

  return (
    <section className="rounded-xl border border-border bg-card shadow-sm" aria-labelledby="blocked-title">
      <div className="border-b border-border px-4 py-4 sm:px-5">
        <h2 id="blocked-title" className="text-base font-semibold">Blocked periods</h2>
        <p className="mt-1 text-sm text-muted-foreground tabular">
          {formatCount(upcoming.length)} upcoming
        </p>
      </div>

      <div className="grid gap-6 p-4 sm:p-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="min-w-0">
          <div className="mb-2 flex items-center justify-between gap-2">
            <Button type="button" variant="ghost" size="icon" onClick={() => moveMonth(-1)} aria-label="Previous month">
              <ChevronLeft aria-hidden />
            </Button>
            <p className="font-medium tabular" aria-live="polite">
              {month.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}
            </p>
            <Button type="button" variant="ghost" size="icon" onClick={() => moveMonth(1)} aria-label="Next month">
              <ChevronRight aria-hidden />
            </Button>
          </div>

          <div role="grid" aria-label="Blocked period calendar" className="grid grid-cols-7 overflow-hidden rounded-lg border border-border">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
              <div key={day} role="columnheader" className="border-b border-border bg-muted/40 py-2 text-center text-xs font-semibold text-muted-foreground">
                {day}
              </div>
            ))}
            {calendarDays.map((date) => {
              const key = dateKey(date);
              const blocked = upcoming.find((block) => inPeriod(key, block));
              const outsideMonth = date.getUTCMonth() !== month.getUTCMonth();
              const selectedDay = key === selected;
              return (
                <button
                  key={key}
                  type="button"
                  role="gridcell"
                  aria-selected={selectedDay}
                  aria-label={`${formatDayKeyLong(key)}${blocked ? `, blocked: ${blocked.reason}` : ", not blocked"}`}
                  onClick={() => setSelected(key)}
                  className={cn(
                    "relative grid aspect-square min-h-12 place-items-center border-r border-b border-border text-sm tabular transition-colors focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring",
                    outsideMonth && "text-muted-foreground",
                    selectedDay ? "bg-primary text-primary-foreground" : "hover:bg-accent",
                  )}
                >
                  {date.getUTCDate()}
                  {blocked && (
                    <span aria-hidden className={cn("absolute bottom-1 size-1.5 rounded-full", selectedDay ? "bg-primary-foreground" : "bg-destructive")} />
                  )}
                </button>
              );
            })}
          </div>

          <p className="mt-3 text-sm text-muted-foreground" aria-live="polite">
            <span className="font-semibold text-foreground">{formatDayKeyLong(selected)}:</span>{" "}
            {hit ? `${hit.reason}${hit.note ? ` - ${hit.note}` : ""}` : "Not blocked"}
          </p>
        </div>

        {upcoming.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg bg-muted/40 px-4 py-8 text-center">
            <CalendarCheck2 className="size-6 text-muted-foreground" aria-hidden />
            <p className="mt-2 text-sm font-medium">No blocked time</p>
            <p className="text-xs text-muted-foreground">You&apos;re available on every working day.</p>
          </div>
        ) : (
          <ul className="space-y-2 self-start" aria-label="Upcoming blocked periods">
            {upcoming.map((block) => (
              <li key={block.id} className="flex items-start gap-3 rounded-lg border border-border px-4 py-3">
                <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-destructive" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold break-words">{block.reason}</p>
                  <p className="text-sm text-muted-foreground tabular">{rangeLabel(block)}</p>
                  {block.note && <p className="mt-0.5 truncate text-xs text-muted-foreground">{block.note}</p>}
                </div>
                <ConfirmDialog
                  tone="destructive"
                  trigger={
                    <button
                      type="button"
                      aria-label={`Remove ${block.reason}, ${rangeLabel(block)}`}
                      className="grid size-12 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-status-canc-bg hover:text-status-canc-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-fine:size-10"
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  }
                  title="Remove this block?"
                  description={`${block.reason}, ${rangeLabel(block)}. These slots will open for booking again.`}
                  confirmLabel="Remove block"
                  cancelLabel="Keep block"
                  onConfirm={() => remove(block)}
                  icon={Trash2}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
