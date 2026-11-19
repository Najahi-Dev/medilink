"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Banknote, CalendarClock, CalendarX2, CheckCheck, CircleAlert, CreditCard, Eye, LogIn, Printer, Stethoscope, UserX } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { FormMessage } from "@/components/auth/form-message";
import { VisitStatusBadge, visitStatusLabel, type VisitStatus } from "@/components/appointments/visit-status-badge";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FieldError } from "@/components/forms/field-error";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DateField } from "@/components/forms/date-time-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatMoneyIn } from "@/lib/format";
import { dayKeyIn, formatDateTimeIn, formatTimeIn } from "@/lib/format-zoned";
import { REQUESTED_BY, SOURCE_LABEL, type AppointmentDetail, type AppointmentRow } from "./types";

// One appointment (C10) in a side panel: who, when, history, payments, and what the clinic can do
// next. Changes go through POST /appointments/:id/status, /cancel and /reschedule. At the front
// desk (`desk`, RC-5) it also takes a cash or card payment (POST /payments) and prints the slip.

const OPEN: VisitStatus[] = ["pending", "confirmed", "arrived", "in_progress"];

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5 py-2.5 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

type RowLike = Pick<AppointmentRow, "id" | "startsAt"> & { patient: { name: string } | null };

export function AppointmentDetails({ row, timezone, today, desk = false, manage = false }: { row: RowLike; timezone: string; today: string; desk?: boolean; manage?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<AppointmentDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = async () => {
    setLoadError(null);
    try {
      const result = await apiFetch<{ data: AppointmentDetail }>(`/api/v1/clinic/appointments/${row.id}`);
      setData(result.data);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
    }
  };
  const refresh = async () => {
    await load();
    router.refresh();
  };

  const setStatus = async (status: VisitStatus, done: string) => {
    await apiFetch(`/api/v1/appointments/${row.id}/status`, { method: "POST", json: { status } });
    toast.success(done);
    await refresh();
  };

  const a = data;
  const ended = a ? new Date(a.endsAt ?? a.startsAt) <= new Date() : false;
  const isToday = a ? dayKeyIn(a.startsAt, timezone) === today : false;

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) void load();
        else setData(null);
      }}
    >
      <SheetTrigger
        render={
          manage ? (
            <Button variant="outline" size="lg" className="justify-start" />
          ) : (
            <Button variant="ghost" size="sm" className="h-12 pointer-fine:h-9" aria-label={`View ${row.patient?.name ?? "appointment"} at ${formatDateTimeIn(row.startsAt, timezone)}`} />
          )
        }
      >
        <Eye aria-hidden />
        {manage ? "Manage booking" : "View"}
      </SheetTrigger>
      <SheetContent title={row.patient?.name ?? "Appointment"} description={<span className="tabular">{formatDateTimeIn(row.startsAt, timezone)} · clinic time</span>}>
        {loadError ? (
          <Alert variant="error" role="alert">
            <CircleAlert aria-hidden />
            <AlertTitle>We couldn&apos;t load this appointment</AlertTitle>
            <AlertDescription>{loadError}</AlertDescription>
          </Alert>
        ) : !a ? (
          <div className="flex justify-center py-10">
            <Loader label="Loading the appointment" />
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <VisitStatusBadge status={a.status} />
              {a.bookingReference && <span className="font-mono text-xs text-muted-foreground">{a.bookingReference.slice(0, 8).toUpperCase()}</span>}
            </div>

            {OPEN.includes(a.status) && (
              <section aria-labelledby={`next-${a.id}`} className="space-y-2">
                <h3 id={`next-${a.id}`} className="text-base font-semibold">
                  Next steps
                </h3>
                <div className="grid gap-2 sm:grid-cols-2">
                  {a.status === "pending" && (
                    <Button variant="outline" size="lg" className="justify-start" onClick={() => setStatus("confirmed", "Appointment confirmed").catch((e: Error) => toast.error(e.message))}>
                      <CheckCheck aria-hidden className="text-status-avail-fg" />
                      Confirm booking
                    </Button>
                  )}
                  {["pending", "confirmed"].includes(a.status) && isToday && (
                    <Button variant="outline" size="lg" className="justify-start" onClick={() => setStatus("arrived", `${a.patient?.name ?? "Patient"} checked in`).catch((e: Error) => toast.error(e.message))}>
                      <LogIn aria-hidden className="text-brand" />
                      Check in
                    </Button>
                  )}
                  {a.status === "arrived" && (
                    <Button variant="outline" size="lg" className="justify-start" onClick={() => setStatus("in_progress", "Consultation started").catch((e: Error) => toast.error(e.message))}>
                      <Stethoscope aria-hidden className="text-brand" />
                      Start consultation
                    </Button>
                  )}
                  {["arrived", "in_progress"].includes(a.status) && (
                    <Button variant="outline" size="lg" className="justify-start" onClick={() => setStatus("completed", "Marked completed").catch((e: Error) => toast.error(e.message))}>
                      <CheckCheck aria-hidden className="text-status-avail-fg" />
                      Mark completed
                    </Button>
                  )}
                  {["pending", "confirmed", "arrived"].includes(a.status) && ended && (
                    <ConfirmDialog
                      icon={UserX}
                      trigger={
                        <Button variant="outline" size="lg" className="justify-start">
                          <UserX aria-hidden className="text-destructive" />
                          Mark no-show
                        </Button>
                      }
                      title="Mark as a no-show?"
                      description={`${a.patient?.name ?? "The patient"} didn't come to this appointment. It counts towards the clinic's no-show rate.`}
                      confirmLabel="Mark no-show"
                      cancelLabel="Go back"
                      onConfirm={() => setStatus("no_show", "Marked as a no-show")}
                    />
                  )}
                  {["pending", "confirmed"].includes(a.status) && <RescheduleButton appointment={a} timezone={timezone} today={today} onDone={refresh} />}
                  {["pending", "confirmed", "arrived"].includes(a.status) && <CancelButton appointment={a} onDone={refresh} />}
                </div>
              </section>
            )}

            {desk && (
              <section aria-labelledby={`desk-${a.id}`} className="space-y-2">
                <h3 id={`desk-${a.id}`} className="text-base font-semibold">
                  At the desk
                </h3>
                <div className="grid gap-2 sm:grid-cols-2">
                  {a.service && a.service.price > 0 && !["cancelled", "no_show"].includes(a.status) && !a.payments.some((p) => p.status === "paid") && (
                    <PaymentButton appointment={a} onDone={refresh} />
                  )}
                  {!["cancelled", "no_show"].includes(a.status) && (
                    <a
                      href={`/reception/slip/${a.id}`}
                      target="_blank"
                      rel="noopener"
                      className={cn(buttonVariants({ variant: "outline", size: "lg" }), "justify-start")}
                    >
                      <Printer aria-hidden className="text-brand" />
                      Print slip
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  )}
                </div>
              </section>
            )}

            <section aria-labelledby={`about-${a.id}`}>
              <h3 id={`about-${a.id}`} className="text-base font-semibold">
                Appointment
              </h3>
              <dl className="mt-1 divide-y">
                <Row label="When">
                  <span className="tabular">
                    {formatDateTimeIn(a.startsAt, timezone)}
                    {a.endsAt && ` to ${formatTimeIn(a.endsAt, timezone)}`}
                  </span>
                </Row>
                <Row label="Doctor">{a.doctor?.name ?? "-"}</Row>
                <Row label="Service">{a.service ? `${a.service.name} · ${formatMoneyIn(a.service.price, "LKR")}` : "Consultation"}</Row>
                <Row label="Visit">{a.consultationType === "online" ? "Video visit" : "In person"}</Row>
                <Row label="Booked via">
                  {SOURCE_LABEL[a.bookingSource]}
                  {a.bookedBy && <span className="text-muted-foreground"> by {a.bookedBy.name}</span>}
                </Row>
                {a.checkedInAt && <Row label="Checked in">{<span className="tabular">{formatTimeIn(a.checkedInAt, timezone)}</span>}</Row>}
                {a.reason && <Row label="Patient's note">{a.reason}</Row>}
                {a.cancellation && (
                  <Row label={a.status === "no_show" ? "No-show" : "Cancelled"}>
                    {a.cancellation.reason ?? "-"}
                    {a.cancellation.requestedBy && <span className="block text-sm text-muted-foreground">By the {REQUESTED_BY[a.cancellation.requestedBy].toLowerCase()}</span>}
                  </Row>
                )}
                {a.rescheduleReason && <Row label="Rescheduled">{a.rescheduleReason}</Row>}
              </dl>
            </section>

            <section aria-labelledby={`patient-${a.id}`}>
              <h3 id={`patient-${a.id}`} className="text-base font-semibold">
                Patient
              </h3>
              <dl className="mt-1 divide-y">
                <Row label="Name">{a.patient?.name ?? "-"}</Row>
                <Row label="Patient ID">{a.patient?.patientId ? <span className="font-mono">{a.patient.patientId}</span> : "-"}</Row>
                <Row label="Phone">{a.patient?.mobile ? <a href={`tel:${a.patient.mobile}`} className="text-primary underline-offset-4 hover:underline tabular">{a.patient.mobile}</a> : "-"}</Row>
                <Row label="Email">{a.patient?.email ?? "-"}</Row>
              </dl>
            </section>

            {a.payments.length > 0 && (
              <section aria-labelledby={`pay-${a.id}`}>
                <h3 id={`pay-${a.id}`} className="text-base font-semibold">
                  Payments
                </h3>
                <ul className="mt-2 divide-y rounded-xl border">
                  {a.payments.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                      <span className="font-semibold tabular">{formatMoneyIn(p.amount, p.currency)}</span>
                      <span className="text-muted-foreground capitalize">{p.method}</span>
                      <span className={cn("font-medium capitalize", p.status === "paid" ? "text-status-avail-fg" : "text-status-pend-fg")}>{p.status}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {a.history.length > 0 && (
              <section aria-labelledby={`hist-${a.id}`}>
                <h3 id={`hist-${a.id}`} className="text-base font-semibold">
                  History
                </h3>
                <ol className="mt-2 space-y-2 border-l-2 pl-4">
                  {a.history.map((h, i) => (
                    <li key={i} className="text-sm">
                      <span className="font-medium">{visitStatusLabel(h.status as VisitStatus)}</span>
                      <span className="text-muted-foreground tabular"> · {formatDateTimeIn(h.at, timezone)}</span>
                      {h.by && <span className="text-muted-foreground"> · {h.by.name}</span>}
                      {h.note && <span className="block text-muted-foreground">{h.note}</span>}
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function CancelButton({ appointment, onDone }: { appointment: AppointmentDetail; onDone: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [requestedBy, setRequestedBy] = useState<"patient" | "clinic" | "">("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const invalid = reason.trim().length < 3;

  const submit = async () => {
    setSubmitted(true);
    if (!requestedBy) return document.getElementById(`cancel-by-${appointment.id}-patient`)?.focus();
    if (invalid) return document.getElementById(`cancel-reason-${appointment.id}`)?.focus();
    setPending(true);
    setError(null);
    try {
      await apiFetch(`/api/v1/appointments/${appointment.id}/cancel`, { method: "POST", json: { reason: reason.trim(), requestedBy } });
      toast.success("Appointment cancelled", { description: "The patient has been told." });
      setOpen(false);
      await onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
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
            <DialogDescription>{appointment.patient?.name ?? "The patient"} is told by notification, email or SMS, with your reason.</DialogDescription>
          </DialogHeader>
          <fieldset aria-describedby={submitted && !requestedBy ? `cancel-by-${appointment.id}-error` : undefined}>
            <legend className="mb-2 text-sm font-medium">Who asked to cancel?</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["patient", "clinic"] as const).map((v) => (
                <label
                  key={v}
                  className={cn(
                    "flex h-12 cursor-pointer items-center justify-center rounded-lg border text-sm font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                    requestedBy === v ? "border-2 border-primary bg-brand-soft text-primary" : "border-border-strong bg-card hover:bg-accent",
                  )}
                >
                  <input id={`cancel-by-${appointment.id}-${v}`} type="radio" name={`cancel-by-${appointment.id}`} className="sr-only" checked={requestedBy === v} onChange={() => setRequestedBy(v)} />
                  {v === "patient" ? "The patient" : "The clinic"}
                </label>
              ))}
            </div>
            <FieldError id={`cancel-by-${appointment.id}-error`} message={submitted && !requestedBy ? "Choose who asked to cancel." : null} />
          </fieldset>
          <div className="space-y-2">
            <Label htmlFor={`cancel-reason-${appointment.id}`}>Reason</Label>
            <textarea
              id={`cancel-reason-${appointment.id}`}
              value={reason}
              rows={3}
              maxLength={1000}
              onChange={(e) => setReason(e.currentTarget.value)}
              aria-invalid={submitted && invalid ? true : undefined}
              aria-describedby={submitted && invalid ? `cancel-reason-${appointment.id}-error` : undefined}
              className="w-full min-w-0 rounded-lg border border-input bg-card px-3.5 py-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive dark:bg-input/30"
            />
            <FieldError id={`cancel-reason-${appointment.id}-error`} message={submitted && invalid ? "Tell the patient why, in a few words." : null} />
          </div>
          <FormMessage id={`cancel-${appointment.id}-message`} error={error} />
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

function PaymentButton({ appointment, onDone }: { appointment: AppointmentDetail; onDone: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState<"cash" | "card">("cash");
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const amount = appointment.service?.price ?? 0;

  const submit = async () => {
    setPending(true);
    setError(null);
    try {
      await apiFetch("/api/v1/payments", { method: "POST", json: { appointmentId: appointment.id, amount, method, ...(reference.trim() && { reference: reference.trim() }) } });
      toast.success("Payment recorded", { description: `${formatMoneyIn(amount, "LKR")} by ${method}.` });
      setOpen(false);
      await onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <Button variant="outline" size="lg" className="justify-start" onClick={() => setOpen(true)}>
        <Banknote aria-hidden className="text-brand" />
        Take payment
      </Button>
      <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Take payment</DialogTitle>
            <DialogDescription>
              {appointment.service?.name}: <span className="font-semibold text-foreground tabular">{formatMoneyIn(amount, "LKR")}</span>
            </DialogDescription>
          </DialogHeader>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Paid by</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["cash", "card"] as const).map((v) => (
                <label
                  key={v}
                  className={cn(
                    "flex h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border text-sm font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                    method === v ? "border-2 border-primary bg-brand-soft text-primary" : "border-border-strong bg-card hover:bg-accent",
                  )}
                >
                  <input type="radio" name={`pay-method-${appointment.id}`} className="sr-only" checked={method === v} onChange={() => setMethod(v)} />
                  {v === "cash" ? <Banknote className="size-4" aria-hidden /> : <CreditCard className="size-4" aria-hidden />}
                  {v === "cash" ? "Cash" : "Card"}
                </label>
              ))}
            </div>
          </fieldset>
          {method === "card" && (
            <div className="space-y-2">
              <Label htmlFor={`pay-ref-${appointment.id}`}>
                Card receipt number <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input id={`pay-ref-${appointment.id}`} value={reference} maxLength={200} onChange={(e) => setReference(e.currentTarget.value)} autoComplete="off" />
            </div>
          )}
          <FormMessage id={`pay-${appointment.id}-message`} error={error} />
          <DialogFooter>
            <Button variant="outline" size="lg" onClick={() => setOpen(false)} disabled={pending}>
              Not now
            </Button>
            <Button size="lg" onClick={submit} disabled={pending}>
              {pending && <Loader size="sm" label="Saving" className="text-current" />}
              Record payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

type Slot = { id: string; startsAt: string; endsAt: string };

function RescheduleButton({ appointment, timezone, today, onDone }: { appointment: AppointmentDetail; timezone: string; today: string; onDone: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(today);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slotId, setSlotId] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const loadSlots = async (day: string) => {
    setDate(day);
    setSlots(null);
    setSlotId("");
    if (!day || !appointment.doctor) return;
    try {
      const result = await apiFetch<{ data: { slots: Slot[] } }>(`/api/v1/clinic/slots?doctorId=${appointment.doctor.id}&date=${day}`);
      setSlots(result.data.slots);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't load the open times.");
      setSlots([]);
    }
  };

  const submit = async () => {
    if (!slotId) return setError("Choose a new time.");
    setPending(true);
    setError(null);
    try {
      await apiFetch(`/api/v1/appointments/${appointment.id}/reschedule`, { method: "POST", json: { slotId, ...(reason.trim() && { reason: reason.trim() }) } });
      toast.success("Appointment moved", { description: "The patient has been told the new time." });
      setOpen(false);
      await onDone();
    } catch (err) {
      setError(err instanceof ApiError ? (err.code === "SLOT_TAKEN" ? "Someone just booked that time. Choose another." : err.message) : "We couldn't reach MediLink. Check your connection and try again.");
      if (err instanceof ApiError && err.code === "SLOT_TAKEN") void loadSlots(date);
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <Button
        variant="outline"
        size="lg"
        className="justify-start"
        onClick={() => {
          setOpen(true);
          setError(null);
          void loadSlots(date);
        }}
      >
        <CalendarClock aria-hidden className="text-brand" />
        Reschedule
      </Button>
      <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Move to another time</DialogTitle>
            <DialogDescription>Open times with {appointment.doctor?.name ?? "the same doctor"}, clinic time. The patient is told.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor={`resched-date-${appointment.id}`}>Day</Label>
            <DateField id={`resched-date-${appointment.id}`} min={today} value={date} onValueChange={(value) => void loadSlots(value)} className="tabular sm:max-w-48" />
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Time</legend>
            {slots === null ? (
              <Loader size="sm" label="Loading open times" />
            ) : slots.length ? (
              <div className="grid max-h-56 grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2 overflow-y-auto p-0.5">
                {slots.map((s) => (
                  <label
                    key={s.id}
                    className={cn(
                      "flex h-12 cursor-pointer items-center justify-center rounded-lg border text-sm font-medium tabular has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                      slotId === s.id ? "border-2 border-primary bg-primary text-primary-foreground" : "border-border-strong bg-card hover:border-brand hover:bg-accent",
                    )}
                  >
                    <input type="radio" name={`slot-${appointment.id}`} className="sr-only" checked={slotId === s.id} onChange={() => setSlotId(s.id)} />
                    {formatTimeIn(s.startsAt, timezone)}
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No open times that day. Try another day.</p>
            )}
          </fieldset>
          <div className="space-y-2">
            <Label htmlFor={`resched-reason-${appointment.id}`}>
              Reason <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input id={`resched-reason-${appointment.id}`} value={reason} maxLength={1000} onChange={(e) => setReason(e.currentTarget.value)} />
          </div>
          <FormMessage id={`resched-${appointment.id}-message`} error={error} />
          <DialogFooter>
            <Button variant="outline" size="lg" onClick={() => setOpen(false)} disabled={pending}>
              Keep current time
            </Button>
            <Button size="lg" onClick={submit} disabled={pending || !slotId}>
              {pending && <Loader size="sm" label="Moving" className="text-current" />}
              Move appointment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
