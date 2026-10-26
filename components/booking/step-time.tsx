"use client";

import { Building2, Video } from "lucide-react";
import { cn } from "cn";
import type { BookingDay, Doctor, VisitType } from "@/lib/clinic-data";
import { formatMoney } from "@/lib/format";
import { DateStrip, DateStripSkeleton } from "./date-strip";
import { SlotPicker, SlotPickerSkeleton } from "./slot-picker";

export function StepTime({
  doctor,
  visitType,
  onVisitType,
  days,
  selectedDay,
  onSelectDay,
  slot,
  onSelectSlot,
}: {
  doctor: Doctor;
  visitType: VisitType;
  onVisitType: (v: VisitType) => void;
  /** null until the client clock is known */
  days: BookingDay[] | null;
  selectedDay: BookingDay | null;
  onSelectDay: (key: string) => void;
  slot: number | null;
  onSelectSlot: (minutes: number) => void;
}) {
  const options = [
    { id: "clinic" as const, label: "In-clinic visit", fee: doctor.fee, icon: Building2 },
    { id: "video" as const, label: "Video consultation", fee: doctor.videoFee, icon: Video },
  ];

  const nextAvailable =
    days && selectedDay
      ? days.slice(days.indexOf(selectedDay) + 1).find((d) => d.slots.some((s) => s.available))
      : undefined;

  return (
    <div className="space-y-8">
      <section>
        <h2 id="visit-type-label" className="text-base font-semibold">
          Visit type
        </h2>
        <div role="radiogroup" aria-labelledby="visit-type-label" className="mt-3 grid grid-cols-2 gap-3">
          {options.map(({ id, label, fee, icon: Icon }) => (
            <label
              key={id}
              className={cn(
                "flex min-h-[4.5rem] cursor-pointer flex-col justify-center gap-1 rounded-xl border bg-card p-3 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring sm:flex-row sm:items-center sm:justify-start sm:gap-3 sm:p-4",
                visitType === id
                  ? "border-2 border-primary bg-accent"
                  : "border-border-strong hover:border-brand",
              )}
            >
              <input
                type="radio"
                name="visit-type"
                value={id}
                checked={visitType === id}
                onChange={() => onVisitType(id)}
                className="sr-only"
              />
              <Icon
                className={cn("size-5 shrink-0", visitType === id ? "text-primary" : "text-muted-foreground")}
                aria-hidden
              />
              <span className="min-w-0">
                <span className="block text-sm leading-tight font-medium sm:text-base">{label}</span>
                <span className="tabular block text-sm text-muted-foreground">{formatMoney(fee)}</span>
              </span>
            </label>
          ))}
        </div>
      </section>

      <section>
        {days && selectedDay ? (
          <DateStrip days={days} selectedKey={selectedDay.key} onSelect={onSelectDay} />
        ) : (
          <DateStripSkeleton />
        )}
      </section>

      <section aria-labelledby="time-label">
        <h2 id="time-label" className="mb-3 text-base font-semibold">
          Time
        </h2>
        {selectedDay ? (
          <SlotPicker
            slots={selectedDay.slots}
            selected={slot}
            onSelect={onSelectSlot}
            onNextAvailable={nextAvailable ? () => onSelectDay(nextAvailable.key) : undefined}
          />
        ) : (
          <SlotPickerSkeleton />
        )}
      </section>
    </div>
  );
}
