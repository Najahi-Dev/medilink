"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarOff } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { AffectedAppointmentsDialog } from "@/components/clinic/affected-appointments-dialog";
import type { Affected, Strategy } from "@/components/clinic/types";
import { FormMessage } from "@/components/auth/form-message";
import { FieldError } from "@/components/forms/field-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatCount } from "@/lib/format";

type Clash = { _id: string; startsAt: string; status: string; patient: { name: string } | null };

const reasonOptions = [
  "Annual leave",
  "Sick leave",
  "Conference",
  "Training",
  "Personal",
  "Other",
];

const toMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

export function BlockTimeForm({ today }: { today: string }) {
  const router = useRouter();
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [allDay, setAllDay] = useState(true);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("12:30");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [affected, setAffected] = useState<Affected | null>(null);

  const errors = submitted
    ? {
        ...(!startDate && { startDate: "Choose a start date." }),
        ...(startDate && endDate && endDate < startDate && { endDate: "The end date must be on or after the start date." }),
        ...(!allDay && startDate === endDate && endTime <= startTime && { time: "The end time must be after the start time." }),
        ...(!reason && { reason: "Choose a reason." }),
      }
    : {};

  const reset = () => {
    setStartDate(today);
    setEndDate(today);
    setAllDay(true);
    setStartTime("09:00");
    setEndTime("12:30");
    setReason("");
    setNote("");
    setSubmitted(false);
  };

  const send = async (action?: "block_notify" | "block_cancel") => {
    const result = await apiFetch<{ data: { cancelled: number; notified: number } }>("/api/v1/availability/time-off/mine", {
      method: "POST",
      json: {
        allDay,
        startDate,
        endDate: endDate || startDate,
        ...(!allDay && { startTime, endTime }),
        reason,
        ...(note.trim() && { note: note.trim() }),
        ...(action && { action }),
      },
    });
    const cancelled = result.data.cancelled;
    const notified = result.data.notified;
    toast.success(cancelled ? "Time blocked and appointments cancelled" : "Time blocked", {
      description: cancelled
        ? `${formatCount(cancelled)} ${cancelled === 1 ? "appointment" : "appointments"} cancelled and the patient told.`
        : notified
          ? `${formatCount(notified)} ${notified === 1 ? "patient" : "patients"} told about the change.`
          : undefined,
    });
    reset();
    router.refresh();
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    setError(null);
    if (
      !startDate ||
      (endDate && endDate < startDate) ||
      (!allDay && startDate === endDate && toMinutes(endTime) <= toMinutes(startTime)) ||
      !reason
    ) {
      return;
    }

    setPending(true);
    try {
      await send();
    } catch (err) {
      if (err instanceof ApiError && err.code === "SCHEDULE_CONFLICT") {
        const clashes = ((err.data?.data as { affectedAppointments?: Clash[] })?.affectedAppointments) ?? [];
        setAffected({
          affectedCount: clashes.length,
          affected: clashes.map((clash) => ({
            id: clash._id,
            startsAt: clash.startsAt,
            status: clash.status,
            patient: clash.patient,
            doctor: null,
          })),
        });
      } else {
        setError(err instanceof ApiError ? err.message : "We couldn't block this time. Please try again.");
      }
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <form
        noValidate
        onSubmit={submit}
        className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5"
        aria-labelledby="block-title"
      >
        <h2 id="block-title" className="text-base font-semibold">Block time or add leave</h2>
        <p className="mt-1 max-w-[65ch] text-sm text-muted-foreground">
          Patients can&apos;t book blocked time. We&apos;ll check for existing bookings first.
        </p>

        <div className="mt-5 space-y-4">
          <fieldset aria-describedby={errors.startDate || errors.endDate ? "block-dates-error" : undefined}>
            <legend className="sr-only">Blocked period</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label htmlFor="block-start">From</Label>
                <Input
                  id="block-start"
                  type="date"
                  min={today}
                  value={startDate}
                  onChange={(event) => setStartDate(event.currentTarget.value)}
                  aria-invalid={Boolean(errors.startDate)}
                  className="tabular"
                />
                <FieldError id="block-start-error" message={errors.startDate} />
              </div>
              <div className="min-w-0 space-y-2">
                <Label htmlFor="block-end">
                  To <span className="font-normal text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id="block-end"
                  type="date"
                  min={startDate || today}
                  value={endDate}
                  onChange={(event) => setEndDate(event.currentTarget.value)}
                  aria-invalid={Boolean(errors.endDate)}
                  className="tabular"
                />
                <FieldError id="block-end-error" message={errors.endDate} />
              </div>
            </div>
          </fieldset>

          <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4 rounded-lg has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-ring">
            <span>
              <span className="block font-medium">All day</span>
              <span className="block text-sm text-muted-foreground">
                {allDay ? "Blocks every slot on these days." : "Only the hours below are blocked."}
              </span>
            </span>
            <input
              type="checkbox"
              role="switch"
              className="sr-only"
              checked={allDay}
              onChange={(event) => setAllDay(event.currentTarget.checked)}
            />
            <span aria-hidden className={cn("relative h-7 w-12 shrink-0 rounded-full border-2 transition-colors", allDay ? "border-primary bg-primary" : "border-border-strong bg-surface-subtle")}>
              <span className={cn("absolute top-0.5 size-5 rounded-full shadow-sm transition-transform", allDay ? "translate-x-5.5 bg-primary-foreground" : "translate-x-0.5 bg-muted-foreground")} />
            </span>
          </label>

          {!allDay && (
            <div>
              <div className="grid grid-cols-2 gap-3">
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="block-start-time">Start time</Label>
                  <Input id="block-start-time" type="time" step={900} value={startTime} onChange={(event) => setStartTime(event.currentTarget.value)} className="tabular" />
                </div>
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="block-end-time">End time</Label>
                  <Input id="block-end-time" type="time" step={900} value={endTime} onChange={(event) => setEndTime(event.currentTarget.value)} aria-invalid={Boolean(errors.time)} className="tabular" />
                </div>
              </div>
              <FieldError id="block-time-error" message={errors.time} />
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="block-reason">Reason</Label>
            <select
              id="block-reason"
              value={reason}
              onChange={(event) => setReason(event.currentTarget.value)}
              aria-invalid={Boolean(errors.reason)}
              className="h-12 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 pointer-fine:h-11"
            >
              <option value="">Select a reason</option>
              {reasonOptions.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
            <FieldError id="block-reason-error" message={errors.reason} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="block-note">
              Note <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <textarea
              id="block-note"
              rows={2}
              maxLength={160}
              value={note}
              onChange={(event) => setNote(event.currentTarget.value)}
              placeholder="Only visible to clinic staff"
              className="w-full resize-y rounded-lg border border-input bg-card px-3 py-2 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>

          <FormMessage id="block-time-message" error={error} />

          <Button type="submit" className="w-full sm:w-auto" disabled={pending}>
            {pending ? <Loader size="sm" label="Blocking time" className="text-current" /> : <CalendarOff aria-hidden />}
            Block time
          </Button>
        </div>
      </form>

      <AffectedAppointmentsDialog
        open={affected !== null}
        onOpenChange={(open) => !open && setAffected(null)}
        affected={affected}
        title="Appointments are in this period"
        description={`${formatCount(affected?.affectedCount ?? 0)} booked ${affected?.affectedCount === 1 ? "appointment is" : "appointments are"} in the time you chose.`}
        keepLabel="Block and tell patients"
        keepNote="Existing bookings stay in place, and each patient is told to contact the clinic."
        onChoose={async (strategy: Strategy) => {
          await send(strategy === "cancel" ? "block_cancel" : "block_notify");
          setAffected(null);
        }}
      />
    </>
  );
}