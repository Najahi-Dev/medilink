"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, CalendarX2, Check, Star } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { FormMessage } from "@/components/auth/form-message";
import { FieldError } from "@/components/forms/field-error";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatDayKeyLong } from "@/lib/format";
import { formatDateTimeIn, formatTimeIn } from "@/lib/format-zoned";
import type { DoctorProfile, Slot } from "./types";

// What a patient can do with one appointment (PT-5): cancel with a reason, move it to another free
// time with the same doctor, and review a completed visit. The clinic's cut-off is checked by the
// server too; these buttons only show when it allows them.

const TEXTAREA = "w-full min-w-0 rounded-lg border border-input bg-card px-3.5 py-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive dark:bg-input/30";
const message = (err: unknown) => (err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");

export function CancelAppointment({ id, when }: { id: string; when: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const invalid = reason.trim().length < 3;
  const submit = async () => {
    setSubmitted(true);
    if (invalid) return document.getElementById("cancel-reason")?.focus();
    setPending(true);
    setError(null);
    try {
      await apiFetch(`/api/v1/appointments/${id}/cancel`, { method: "POST", json: { reason: reason.trim() } });
      toast.success("Appointment cancelled");
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(message(err));
    } finally {
      setPending(false);
    }
  };
  return (
    <>
      <Button variant="outline" size="lg" className="justify-start" onClick={() => setOpen(true)}>
        <CalendarX2 aria-hidden className="text-destructive" />
        Cancel appointment
      </Button>
      <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel this appointment?</DialogTitle>
            <DialogDescription>
              <span className="tabular">{when}</span>. The time is freed for someone else.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="cancel-reason">Why are you cancelling?</Label>
            <textarea id="cancel-reason" rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.currentTarget.value)} placeholder="e.g. I'm feeling better" aria-invalid={submitted && invalid ? true : undefined} aria-describedby={submitted && invalid ? "cancel-reason-error" : undefined} className={TEXTAREA} />
            <FieldError id="cancel-reason-error" message={submitted && invalid ? "Tell the clinic why, in a few words." : null} />
          </div>
          <FormMessage id="cancel-message" error={error} />
          <DialogFooter>
            <Button variant="outline" size="lg" onClick={() => setOpen(false)} disabled={pending}>
              Keep appointment
            </Button>
            <Button variant="destructive" size="lg" onClick={submit} disabled={pending}>
              {pending && <Loader size="sm" label="Cancelling" className="text-current" />}
              Cancel appointment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function RescheduleAppointment({ id, doctorId, timezone }: { id: string; doctorId: string; timezone: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState<DoctorProfile["days"] | null>(null);
  const [day, setDay] = useState("");
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || days) return;
    apiFetch<{ data: DoctorProfile }>(`/api/v1/patient/doctors/${doctorId}`)
      .then((r) => {
        setDays(r.data.days);
        setDay(r.data.days.find((d) => d.open > 0)?.date ?? r.data.today);
      })
      .catch((err) => {
        setError(message(err));
        setDays([]);
      });
  }, [open, days, doctorId]);

  useEffect(() => {
    if (!day) return;
    let live = true;
    apiFetch<{ data: { slots: Slot[] } }>(`/api/v1/patient/doctors/${doctorId}/slots?date=${day}`)
      .then((r) => live && setSlots(r.data.slots))
      .catch(() => live && setSlots([]));
    return () => {
      live = false;
    };
  }, [day, doctorId]);

  const submit = async () => {
    if (!slot) return setError("Choose a new time.");
    setPending(true);
    setError(null);
    try {
      await apiFetch(`/api/v1/appointments/${id}/reschedule`, { method: "POST", json: { slotId: slot.id } });
      toast.success("Appointment moved", { description: formatDateTimeIn(slot.startsAt, timezone) });
      setOpen(false);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.code === "SLOT_TAKEN") {
        setError("Someone just booked that time. Please choose another.");
        setSlot(null);
        setSlots(null);
        setDay((d) => d);
        apiFetch<{ data: { slots: Slot[] } }>(`/api/v1/patient/doctors/${doctorId}/slots?date=${day}`).then((r) => setSlots(r.data.slots)).catch(() => setSlots([]));
      } else setError(message(err));
    } finally {
      setPending(false);
    }
  };

  const open_ = days?.filter((d) => d.open > 0) ?? [];
  return (
    <>
      <Button variant="outline" size="lg" className="justify-start" onClick={() => setOpen(true)}>
        <CalendarClock aria-hidden className="text-brand" />
        Change date or time
      </Button>
      <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Move to another time</DialogTitle>
            <DialogDescription>Same doctor and clinic. Times are in the clinic&apos;s local time.</DialogDescription>
          </DialogHeader>
          {days === null ? (
            <Loader size="sm" label="Loading free days" />
          ) : open_.length ? (
            <>
              <fieldset>
                <legend className="mb-2 text-sm font-medium">Day</legend>
                <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-none">
                  {open_.slice(0, 14).map((d) => (
                    <label
                      key={d.date}
                      className={cn(
                        "flex min-h-12 shrink-0 cursor-pointer items-center rounded-lg border px-3 text-sm font-medium tabular has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                        day === d.date ? "border-2 border-primary bg-brand-soft text-primary-strong" : "border-border-strong bg-card hover:bg-accent",
                      )}
                    >
                      <input
                        type="radio"
                        name="resched-day"
                        className="sr-only"
                        checked={day === d.date}
                        onChange={() => {
                          setDay(d.date);
                          setSlot(null);
                          setSlots(null);
                        }}
                      />
                      {formatDayKeyLong(d.date).split(",").slice(0, 2).join(",")}
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="mb-2 text-sm font-medium">Time</legend>
                {slots === null ? (
                  <Loader size="sm" label="Loading free times" />
                ) : slots.length ? (
                  <div className="grid max-h-56 grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2 overflow-y-auto p-0.5">
                    {slots.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        aria-pressed={slot?.id === s.id}
                        onClick={() => setSlot(s)}
                        className={cn(
                          "flex h-12 items-center justify-center gap-1 rounded-lg border text-sm font-medium tabular focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                          slot?.id === s.id ? "border-2 border-primary bg-primary text-primary-foreground" : "border-border-strong bg-card hover:border-brand hover:bg-accent",
                        )}
                      >
                        {slot?.id === s.id && <Check className="size-4" aria-hidden />}
                        {formatTimeIn(s.startsAt, timezone)}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No free times that day. Choose another day.</p>
                )}
              </fieldset>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Your doctor has no free times in the next few weeks. Please message the clinic.</p>
          )}
          <FormMessage id="resched-message" error={error} />
          <DialogFooter>
            <Button variant="outline" size="lg" onClick={() => setOpen(false)} disabled={pending}>
              Keep current time
            </Button>
            <Button size="lg" onClick={submit} disabled={pending || !slot}>
              {pending && <Loader size="sm" label="Moving" className="text-current" />}
              Move appointment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function ReviewForm({ appointmentId, doctor }: { appointmentId: string; doctor: string }) {
  const router = useRouter();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!rating) return document.getElementById("rv-1")?.focus();
    setPending(true);
    setError(null);
    try {
      await apiFetch("/api/v1/reviews", { method: "POST", json: { appointmentId, rating, ...(comment.trim() && { comment: comment.trim() }) } });
      toast.success("Thanks for your review");
      router.refresh();
    } catch (err) {
      setError(message(err));
    } finally {
      setPending(false);
    }
  };
  const LABELS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <fieldset aria-describedby={submitted && !rating ? "rv-error" : undefined}>
        <legend className="mb-2 text-sm font-medium">How was your visit with {doctor}?</legend>
        <div className="flex flex-wrap gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="flex size-12 cursor-pointer items-center justify-center rounded-lg has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring hover:bg-accent">
              <input id={`rv-${n}`} type="radio" name="rv" className="sr-only" checked={rating === n} onChange={() => setRating(n)} aria-label={`${n} out of 5, ${LABELS[n]}`} />
              <Star className={cn("size-7", n <= rating ? "fill-brand text-brand" : "text-border-strong")} aria-hidden />
            </label>
          ))}
          {rating > 0 && <span className="self-center pl-2 text-sm font-medium">{LABELS[rating]}</span>}
        </div>
        <FieldError id="rv-error" message={submitted && !rating ? "Choose from 1 to 5 stars." : null} />
      </fieldset>
      <div className="space-y-2">
        <Label htmlFor="rv-comment">
          Your comments <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <textarea id="rv-comment" rows={3} maxLength={2000} value={comment} onChange={(e) => setComment(e.currentTarget.value)} className={TEXTAREA} aria-describedby="rv-hint" />
        <p id="rv-hint" className="text-sm text-muted-foreground">
          Shown on the doctor&apos;s profile with your first name.
        </p>
      </div>
      <FormMessage id="rv-message" error={error} />
      <Button type="submit" disabled={pending}>
        {pending && <Loader size="sm" label="Sending" className="text-current" />}
        Send review
      </Button>
    </form>
  );
}
