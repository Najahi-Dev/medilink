"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarOff, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { FormMessage } from "@/components/auth/form-message";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FieldError } from "@/components/forms/field-error";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/forms/date-time-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatCount, formatDayKeyLong } from "@/lib/format";
import { AffectedAppointmentsDialog } from "./affected-appointments-dialog";
import type { Affected, MyClinic, Strategy } from "./types";

// Holidays and closures (C8): days the whole clinic is closed. POST / DELETE /clinic/closures.
// Adding a day with bookings asks first whether to keep or cancel them.

type Added = { data: { cancelled: number } };

export function ClinicClosures({ clinic }: { clinic: MyClinic }) {
  const router = useRouter();
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [dateError, setDateError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [affected, setAffected] = useState<Affected | null>(null);

  const send = async (strategy?: Strategy) => {
    const result = await apiFetch<Added>("/api/v1/clinic/closures", {
      method: "POST",
      json: { date, ...(reason.trim() && { reason: reason.trim() }), ...(strategy && { strategy }) },
    });
    const { cancelled } = result.data;
    toast.success(`Closed on ${formatDayKeyLong(date)}`, {
      description: cancelled ? `${formatCount(cancelled)} ${cancelled === 1 ? "appointment" : "appointments"} cancelled and the patients told.` : undefined,
    });
    setDate("");
    setReason("");
    router.refresh();
  };

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!date) {
      setDateError("Choose the day the clinic is closed.");
      document.getElementById("closure-date")?.focus();
      return;
    }
    if (date < clinic.today) {
      setDateError("Choose today or a later date.");
      document.getElementById("closure-date")?.focus();
      return;
    }
    setDateError(null);
    setError(null);
    setPending(true);
    try {
      await send();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && err.data?.data && "affected" in (err.data.data as object)) {
        setAffected(err.data.data as Affected);
      } else {
        setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
      }
    } finally {
      setPending(false);
    }
  }

  const remove = async (day: string) => {
    await apiFetch(`/api/v1/clinic/closures/${day}`, { method: "DELETE" });
    toast.success(`Open as usual on ${formatDayKeyLong(day)}`);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      {clinic.closures.length ? (
        <ul className="divide-y rounded-xl border">
          {clinic.closures.map((closure) => (
            <li key={closure.date} className="flex flex-wrap items-center justify-between gap-3 p-3 sm:px-4">
              <span className="flex min-w-0 items-start gap-3">
                <CalendarOff className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
                <span className="min-w-0">
                  <span className="block font-medium tabular">{formatDayKeyLong(closure.date)}</span>
                  <span className="block text-sm break-words text-muted-foreground">{closure.reason ?? "Closed"}</span>
                </span>
              </span>
              <ConfirmDialog
                icon={Trash2}
                trigger={
                  <Button variant="ghost" size="sm" className="h-12 pointer-fine:h-9" aria-label={`Remove the closure on ${formatDayKeyLong(closure.date)}`}>
                    <Trash2 aria-hidden />
                    Remove
                  </Button>
                }
                title="Open as usual that day?"
                description={`${formatDayKeyLong(closure.date)} goes back to the normal opening hours and patients can book it again. Appointments cancelled for the closure stay cancelled.`}
                confirmLabel="Open as usual"
                cancelLabel="Keep it closed"
                onConfirm={() => remove(closure.date)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed p-4 text-center text-muted-foreground">No closures planned. Add holidays and other days the clinic is shut.</p>
      )}

      <form onSubmit={add} noValidate className="space-y-4">
        <h3 className="text-base font-semibold">Add a closure</h3>
        <div className="grid gap-4 sm:grid-cols-[12rem_minmax(0,1fr)]">
          <div className="min-w-0 space-y-2">
            <Label htmlFor="closure-date">Date</Label>
            <DateField
              id="closure-date"
              min={clinic.today}
              value={date}
              onValueChange={(value) => setDate(value)}
              className="tabular"
              aria-invalid={dateError ? true : undefined}
              aria-describedby={dateError ? "closure-date-error" : undefined}
            />
            <FieldError id="closure-date-error" message={dateError} />
          </div>
          <div className="min-w-0 space-y-2">
            <Label htmlFor="closure-reason">
              Reason <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input id="closure-reason" value={reason} maxLength={120} placeholder="e.g. Poya day" onChange={(e) => setReason(e.currentTarget.value)} />
          </div>
        </div>
        <FormMessage id="closure-form-message" error={error} />
        <div className="flex justify-end">
          <Button type="submit" variant="outline" size="lg" disabled={pending} className="w-full sm:w-auto">
            {pending ? <Loader size="sm" label="Adding" className="text-current" /> : <CalendarOff aria-hidden />}
            Add closure
          </Button>
        </div>
      </form>

      <AffectedAppointmentsDialog
        open={affected !== null}
        onOpenChange={(open) => !open && setAffected(null)}
        affected={affected}
        title={date ? `Appointments are booked on ${formatDayKeyLong(date)}` : "Appointments are booked that day"}
        onChoose={async (strategy) => {
          try {
            await send(strategy);
          } catch (err) {
            throw new Error(err instanceof ApiError ? err.message : "We couldn't add the closure. Please try again.");
          }
        }}
      />
    </div>
  );
}
