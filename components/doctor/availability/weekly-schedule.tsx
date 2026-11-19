"use client";

import { useState } from "react";
import { Copy, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type ScheduleType = "both" | "in_person" | "online";

type WeeklyDay = {
  day: string;
  enabled: boolean;
  start: string;
  end: string;
  breakStart: string;
  breakEnd: string;
  slot: number;
  type: ScheduleType;
  clinic: string;
};

const initialDays: WeeklyDay[] = [
  { day: "Monday", enabled: true, start: "08:30", end: "17:00", breakStart: "12:30", breakEnd: "13:30", slot: 45, type: "both", clinic: "Riverside" },
  { day: "Tuesday", enabled: true, start: "09:00", end: "17:00", breakStart: "12:30", breakEnd: "13:30", slot: 45, type: "both", clinic: "Riverside" },
  { day: "Wednesday", enabled: true, start: "09:00", end: "16:00", breakStart: "12:30", breakEnd: "13:30", slot: 45, type: "in_person", clinic: "Riverside" },
  { day: "Thursday", enabled: true, start: "09:00", end: "17:00", breakStart: "12:30", breakEnd: "13:30", slot: 45, type: "both", clinic: "Riverside" },
  { day: "Friday", enabled: true, start: "09:00", end: "16:00", breakStart: "12:30", breakEnd: "13:30", slot: 45, type: "both", clinic: "Riverside" },
  { day: "Saturday", enabled: true, start: "09:00", end: "12:30", breakStart: "", breakEnd: "", slot: 30, type: "in_person", clinic: "Harbour" },
  { day: "Sunday", enabled: false, start: "09:00", end: "12:00", breakStart: "", breakEnd: "", slot: 30, type: "in_person", clinic: "Riverside" },
];

const clinics = ["Riverside", "Harbour"];
const slotOptions = [15, 20, 30, 45, 60];
const consultationOptions: { value: ScheduleType; label: string }[] = [
  { value: "both", label: "In-person & online" },
  { value: "in_person", label: "In-person only" },
  { value: "online", label: "Online only" },
];

const toMinutes = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

const slotCount = (day: WeeklyDay) => {
  if (!day.enabled) return 0;
  const breakMinutes =
    day.breakStart && day.breakEnd ? toMinutes(day.breakEnd) - toMinutes(day.breakStart) : 0;
  return Math.max(0, Math.floor((toMinutes(day.end) - toMinutes(day.start) - breakMinutes) / day.slot));
};

const validateDay = (day: WeeklyDay) => {
  if (!day.enabled) return "";
  if (toMinutes(day.end) <= toMinutes(day.start)) return "End time must be after start.";
  if (day.breakStart || day.breakEnd) {
    if (!day.breakStart || !day.breakEnd) return "Set both break times or clear them.";
    if (
      toMinutes(day.breakStart) < toMinutes(day.start) ||
      toMinutes(day.breakEnd) > toMinutes(day.end) ||
      toMinutes(day.breakEnd) <= toMinutes(day.breakStart)
    ) {
      return "Break must sit inside working hours.";
    }
  }
  return "";
};

export function WeeklySchedule() {
  const [saved, setSaved] = useState(initialDays);
  const [days, setDays] = useState(initialDays);
  const [saving, setSaving] = useState(false);

  const dirty = JSON.stringify(days) !== JSON.stringify(saved);
  const errors = days.map(validateDay);
  const hasErrors = errors.some(Boolean);
  const totalSlots = days.reduce((total, day) => total + slotCount(day), 0);

  const update = (index: number, patch: Partial<WeeklyDay>) =>
    setDays((current) => current.map((day, dayIndex) => (dayIndex === index ? { ...day, ...patch } : day)));

  const copyMonday = () => {
    const monday = days[0];
    setDays((current) =>
      current.map((day, index) =>
        index > 0 && index < 5 ? { ...monday, day: day.day, enabled: true } : day,
      ),
    );
  };

  const save = async () => {
    if (hasErrors) return;
    setSaving(true);
    await new Promise((resolve) => window.setTimeout(resolve, 700));
    setSaved(days);
    setSaving(false);
    toast.success("Weekly schedule saved", {
      description: "Applies to new bookings from tomorrow. Existing appointments are unchanged.",
    });
  };

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm" aria-labelledby="weekly-title">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-4 py-4 sm:px-5">
        <div>
          <h2 id="weekly-title" className="text-base font-semibold">
            Weekly schedule
          </h2>
          <p className="mt-1 text-sm text-muted-foreground tabular">{totalSlots} bookable slots per week</p>
        </div>
        <Button type="button" variant="ghost" size="sm" className="h-12 pointer-fine:h-9" onClick={copyMonday}>
          <Copy aria-hidden />
          Copy Monday to weekdays
        </Button>
      </div>

      <div className="hidden grid-cols-[150px_repeat(2,minmax(0,92px))_minmax(0,190px)_minmax(0,110px)_minmax(0,1fr)_minmax(0,1fr)] gap-3 border-b border-border bg-muted/60 px-5 py-2.5 text-xs font-semibold text-muted-foreground 2xl:grid" aria-hidden>
        <span>Day</span>
        <span>Start</span>
        <span>End</span>
        <span>Break</span>
        <span>Slot</span>
        <span>Consultation type</span>
        <span>Clinic</span>
      </div>

      <ul className="divide-y divide-border">
        {days.map((day, index) => (
          <li key={day.day} className={cn("px-4 py-4 sm:px-5", !day.enabled && "bg-muted/40")}>
            <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-[150px_repeat(2,minmax(0,92px))_minmax(0,190px)_minmax(0,110px)_minmax(0,1fr)_minmax(0,1fr)] 2xl:items-center">
              <div className="flex min-h-12 items-center justify-between gap-3 sm:col-span-2 2xl:col-span-1">
                <label className="flex min-h-12 cursor-pointer items-center gap-3 font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-ring">
                  <input
                    type="checkbox"
                    role="switch"
                    className="sr-only"
                    checked={day.enabled}
                    onChange={(event) => update(index, { enabled: event.currentTarget.checked })}
                    aria-describedby={`schedule-${day.day}-state`}
                  />
                  <span aria-hidden className={cn("relative h-7 w-12 rounded-full border-2 transition-colors", day.enabled ? "border-primary bg-primary" : "border-border-strong bg-surface-subtle")}>
                    <span className={cn("absolute top-0.5 size-5 rounded-full shadow-sm transition-transform", day.enabled ? "translate-x-5.5 bg-primary-foreground" : "translate-x-0.5 bg-muted-foreground")} />
                  </span>
                  <span>{day.day}</span>
                </label>
                <span id={`schedule-${day.day}-state`} className="text-sm text-muted-foreground tabular">
                  {day.enabled ? `${slotCount(day)} slots` : "Not available"}
                </span>
              </div>

              {day.enabled ? (
                <>
                  <div className="grid grid-cols-2 gap-3 sm:col-span-2 2xl:col-span-2">
                    <div className="min-w-0">
                      <Label htmlFor={`${day.day}-start`} className="mb-1.5 text-xs text-muted-foreground 2xl:sr-only">
                        Start
                      </Label>
                      <Input id={`${day.day}-start`} type="time" aria-label={`${day.day} start`} step={900} value={day.start} onChange={(event) => update(index, { start: event.currentTarget.value })} className="tabular" />
                    </div>
                    <div className="min-w-0">
                      <Label htmlFor={`${day.day}-end`} className="mb-1.5 text-xs text-muted-foreground 2xl:sr-only">
                        End
                      </Label>
                      <Input id={`${day.day}-end`} type="time" aria-label={`${day.day} end`} step={900} value={day.end} onChange={(event) => update(index, { end: event.currentTarget.value })} className="tabular" />
                    </div>
                  </div>

                  <div className="sm:col-span-2 2xl:col-span-1">
                    <Label className="mb-1.5 text-xs text-muted-foreground 2xl:sr-only">Break</Label>
                    <div className="flex items-center gap-1.5">
                      <Input type="time" aria-label={`${day.day} break start`} step={900} value={day.breakStart} onChange={(event) => update(index, { breakStart: event.currentTarget.value })} className="min-w-0 tabular" />
                      <span className="text-muted-foreground" aria-hidden>-</span>
                      <Input type="time" aria-label={`${day.day} break end`} step={900} value={day.breakEnd} onChange={(event) => update(index, { breakEnd: event.currentTarget.value })} className="min-w-0 tabular" />
                    </div>
                  </div>

                  <div className="min-w-0">
                    <Label htmlFor={`${day.day}-slot`} className="mb-1.5 text-xs text-muted-foreground 2xl:sr-only">Slot duration</Label>
                    <select id={`${day.day}-slot`} value={day.slot} onChange={(event) => update(index, { slot: Number(event.currentTarget.value) })} className="h-12 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 pointer-fine:h-11">
                      {slotOptions.map((slot) => <option key={slot} value={slot}>{slot} min</option>)}
                    </select>
                  </div>

                  <div className="min-w-0">
                    <Label htmlFor={`${day.day}-type`} className="mb-1.5 text-xs text-muted-foreground 2xl:sr-only">Consultation type</Label>
                    <select id={`${day.day}-type`} value={day.type} onChange={(event) => update(index, { type: event.currentTarget.value as ScheduleType })} className="h-12 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 pointer-fine:h-11">
                      {consultationOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                  </div>

                  <div className="min-w-0 sm:col-span-2 2xl:col-span-1">
                    <Label htmlFor={`${day.day}-clinic`} className="mb-1.5 text-xs text-muted-foreground 2xl:sr-only">Clinic</Label>
                    <select id={`${day.day}-clinic`} value={day.clinic} onChange={(event) => update(index, { clinic: event.currentTarget.value })} className="h-12 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 pointer-fine:h-11">
                      {clinics.map((clinic) => <option key={clinic} value={clinic}>{clinic}</option>)}
                    </select>
                  </div>
                </>
              ) : (
                <p className="self-center text-sm text-muted-foreground sm:col-span-2 2xl:col-span-6">
                  Patients can&apos;t book on {day.day}s.
                </p>
              )}
            </div>
            {errors[index] && (
              <p className="mt-2 rounded-lg bg-status-canc-bg px-3 py-2 text-sm font-medium text-status-canc-fg" role="alert">
                {errors[index]}
              </p>
            )}
          </li>
        ))}
      </ul>

      <div className="flex flex-col-reverse gap-2 border-t border-border bg-muted/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-end sm:px-5">
        <p className="text-xs text-muted-foreground sm:mr-auto">
          {dirty ? "Unsaved changes. Existing appointments won’t move." : "All changes saved"}
        </p>
        <Button type="button" variant="ghost" onClick={() => setDays(saved)} disabled={!dirty || saving}>
          Discard
        </Button>
        <Button type="button" onClick={save} disabled={!dirty || hasErrors || saving}>
          {saving && <LoaderCircle className="animate-spin" aria-hidden />}
          Save schedule
        </Button>
      </div>
    </section>
  );
}