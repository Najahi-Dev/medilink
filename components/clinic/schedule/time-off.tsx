"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarOff, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { FormMessage } from "@/components/auth/form-message";
import { AffectedAppointmentsDialog } from "@/components/clinic/affected-appointments-dialog";
import type { Affected, Strategy } from "@/components/clinic/types";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FieldError } from "@/components/forms/field-error";
import { SearchableSelect } from "@/components/forms/searchable-select";
import { Button } from "@/components/ui/button";
import { DateField, TimeField } from "@/components/forms/date-time-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatCount } from "@/lib/format";

// Time off for a doctor (C9): leave (away) or blocked time (in but not bookable), whole days or
// part of a day, in clinic time. POST /clinic/schedules/time-off. If bookings clash, the admin
// chooses to tell the patients (bookings stay) or cancel those appointments.

type Doctor = { id: string; name: string };
type Clash = { _id: string; startsAt: string; status: string; patient: { name: string } | null };

export function AddTimeOffButton({ doctors, today }: { doctors: Doctor[]; today: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} disabled={!doctors.length}>
        <CalendarOff aria-hidden />
        Add time off
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent title="Add time off" description="Nobody can book the doctor during this time.">
          {open && <TimeOffForm doctors={doctors} today={today} onDone={() => setOpen(false)} />}
        </SheetContent>
      </Sheet>
    </>
  );
}

function TimeOffForm({ doctors, today, onDone }: { doctors: Doctor[]; today: string; onDone: () => void }) {
  const router = useRouter();
  const [doctorId, setDoctorId] = useState(doctors.length === 1 ? doctors[0].id : "");
  const [type, setType] = useState<"leave" | "block">("leave");
  const [allDay, setAllDay] = useState(true);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("12:00");
  const [reason, setReason] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [affected, setAffected] = useState<Affected | null>(null);

  const errors = submitted
    ? {
        ...(!doctorId && { doctor: "Choose the doctor." }),
        ...(endDate < startDate && { dates: "The end date must be on or after the start date." }),
        ...(!allDay && startDate === endDate && endTime <= startTime && { dates: "The end time must be after the start time." }),
      }
    : {};

  const send = async (action?: "block_notify" | "block_cancel") => {
    const result = await apiFetch<{ message: string; data: { cancelled: number; notified: number } }>("/api/v1/clinic/schedules/time-off", {
      method: "POST",
      json: { doctorId, type, allDay, startDate, endDate, ...(!allDay && { startTime, endTime }), ...(reason.trim() && { reason: reason.trim() }), ...(action && { action }) },
    });
    const { cancelled, notified } = result.data;
    toast.success("Time off saved", {
      description: cancelled
        ? `${formatCount(cancelled)} ${cancelled === 1 ? "appointment" : "appointments"} cancelled and the patients told.`
        : notified
          ? `${formatCount(notified)} ${notified === 1 ? "patient was" : "patients were"} told about the change.`
          : undefined,
    });
    router.refresh();
    onDone();
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!doctorId || endDate < startDate || (!allDay && startDate === endDate && endTime <= startTime)) return;
    setPending(true);
    setError(null);
    try {
      await send();
    } catch (err) {
      if (err instanceof ApiError && err.code === "SCHEDULE_CONFLICT") {
        const clashes = ((err.data?.data as { affectedAppointments?: Clash[] })?.affectedAppointments) ?? [];
        setAffected({
          affectedCount: clashes.length,
          affected: clashes.map((c) => ({ id: c._id, startsAt: c.startsAt, status: c.status, patient: c.patient, doctor: doctors.find((d) => d.id === doctorId) ?? null })),
        });
      } else setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={save} noValidate className="space-y-5">
      <div className="space-y-2">
        <SearchableSelect
          id="timeoff-doctor"
          label="Doctor"
          options={doctors.map((d) => ({ value: d.id, label: d.name }))}
          value={doctorId}
          onChange={setDoctorId}
          placeholder="Choose a doctor"
          searchPlaceholder="Search doctors…"
          emptyText="No doctor matches"
          invalid={Boolean(errors.doctor)}
          errorId="timeoff-doctor-error"
        />
        <FieldError id="timeoff-doctor-error" message={errors.doctor} />
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Type</legend>
        <div className="grid gap-2 min-[360px]:grid-cols-2">
          {(
            [
              ["leave", "Leave", "Away (holiday, sick, training)"],
              ["block", "Blocked time", "In, but not taking bookings"],
            ] as const
          ).map(([value, label, hint]) => (
            <label
              key={value}
              className={cn(
                "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                type === value ? "border-2 border-primary bg-brand-soft" : "border-border-strong hover:bg-accent",
              )}
            >
              <input type="radio" name="timeoff-type" className="size-5 shrink-0 accent-primary" checked={type === value} onChange={() => setType(value)} />
              <span>
                <span className="block font-medium">{label}</span>
                <span className="block text-xs text-muted-foreground">{hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex min-h-12 cursor-pointer items-center gap-3">
        <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={allDay} onChange={(e) => setAllDay(e.currentTarget.checked)} />
        <span className="font-medium">Whole days</span>
      </label>

      <fieldset aria-describedby={errors.dates ? "timeoff-dates-error" : undefined} className="space-y-3">
        <legend className="sr-only">When</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <Label htmlFor="timeoff-start">From</Label>
            <DateField id="timeoff-start" min={today} value={startDate} onValueChange={(value) => setStartDate(value)} className="tabular" />
            {!allDay && <TimeField aria-label="Start time" value={startTime} onValueChange={(value) => setStartTime(value)} className="tabular" />}
          </div>
          <div className="min-w-0 space-y-2">
            <Label htmlFor="timeoff-end">To</Label>
            <DateField id="timeoff-end" min={startDate || today} value={endDate} onValueChange={(value) => setEndDate(value)} className="tabular" />
            {!allDay && <TimeField aria-label="End time" value={endTime} onValueChange={(value) => setEndTime(value)} className="tabular" />}
          </div>
        </div>
        <p className="text-sm text-muted-foreground">Clinic time. Up to 3 months at a time.</p>
        <FieldError id="timeoff-dates-error" message={errors.dates} />
      </fieldset>

      <div className="space-y-2">
        <Label htmlFor="timeoff-reason">
          Reason <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Input id="timeoff-reason" value={reason} maxLength={200} placeholder="e.g. Annual leave" onChange={(e) => setReason(e.currentTarget.value)} />
        <p className="text-sm text-muted-foreground">Patients told about a change see this.</p>
      </div>

      <FormMessage id="timeoff-form-message" error={error} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" size="lg" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Loader size="sm" label="Saving" className="text-current" />}
          Save time off
        </Button>
      </div>

      <AffectedAppointmentsDialog
        open={affected !== null}
        onOpenChange={(o) => !o && setAffected(null)}
        affected={affected}
        title="Patients are booked during this time"
        description={`${formatCount(affected?.affectedCount ?? 0)} booked ${affected?.affectedCount === 1 ? "appointment clashes" : "appointments clash"} with this time off.`}
        keepLabel="Save and tell the patients"
        keepNote="If you only tell them, their bookings stay and reception can reschedule them."
        onChoose={async (strategy: Strategy) => {
          try {
            await send(strategy === "cancel" ? "block_cancel" : "block_notify");
          } catch (err) {
            throw new Error(err instanceof ApiError ? err.message : "We couldn't save the time off. Please try again.");
          }
        }}
      />
    </form>
  );
}

export function RemoveTimeOffButton({ id, label }: { id: string; label: string }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      icon={Trash2}
      trigger={
        <button
          type="button"
          className="inline-flex size-12 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring pointer-fine:size-7"
          aria-label={`Remove time off: ${label}`}
        >
          <Trash2 className="size-4" aria-hidden />
        </button>
      }
      title="Remove this time off?"
      description={`${label}. The doctor can be booked again in their usual hours. Appointments cancelled for it stay cancelled.`}
      confirmLabel="Remove time off"
      cancelLabel="Keep it"
      onConfirm={async () => {
        await apiFetch(`/api/v1/clinic/schedules/time-off/${id}`, { method: "DELETE" });
        toast.success("Time off removed");
        router.refresh();
      }}
    />
  );
}
