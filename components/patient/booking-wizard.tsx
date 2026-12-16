"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Banknote, Building2, CalendarX2, Check, ChevronLeft, ChevronRight, CircleCheck, Clock, CreditCard, FileText, MapPin, Moon, Stethoscope, Sun, Sunrise, UserRound, Video } from "lucide-react";
import { cn } from "cn";
import { FormMessage } from "@/components/auth/form-message";
import { Stepper } from "@/components/booking/stepper";
import { ChoiceCards } from "@/components/forms/choice-cards";
import { FieldError } from "@/components/forms/field-error";
import { StatusBadge } from "@/components/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatCount, formatDayKeyLong, formatMoneyIn } from "@/lib/format";
import { formatDateTimeIn, formatTimeIn } from "@/lib/format-zoned";
import { AddToCalendar } from "./add-to-calendar";
import { AppointmentQr } from "./appointment-qr";
import { PayNowButton, paymentErrorMessage, submitPayhereCheckout } from "./pay-now";
import { directionsUrl, type DoctorProfile, type Slot } from "./types";

// Book with a doctor (PT-3, P7, P8): exactly 3 steps (Time, Details, Review & confirm), then the
// success screen. Choosing a time holds it for 5 minutes (POST /slots/hold) so nobody else takes
// it while the patient fills in the rest; "slot taken" sends them back to the times with the other
// inputs kept. Confirm is POST /appointments. Times are in the clinic's time zone.

type Step = 1 | 2 | 3;
type Type = "in_person" | "online";
type PayMethod = "payhere" | "clinic";
const TITLES: Record<Step, string> = { 1: "Choose a time", 2: "Your visit", 3: "Review and confirm" };
const REASONS = ["Check-up", "Follow-up", "New symptoms", "Prescription refill", "Test results"];
const PERIODS = [
  { id: "morning", label: "Morning", icon: Sunrise, from: 0, to: 12 },
  { id: "afternoon", label: "Afternoon", icon: Sun, from: 12, to: 17 },
  { id: "evening", label: "Evening", icon: Moon, from: 17, to: 24 },
] as const;
const message = (err: unknown) => (err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
const dayShort = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" });
const dayNum = new Intl.DateTimeFormat("en-US", { day: "numeric", timeZone: "UTC" });
const monthShort = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });

type Booked = { id: string; reference: string | null; status: string };

export function BookingWizard({ doctor, initialDate, initialSlot }: { doctor: DoctorProfile; initialDate: string | null; initialSlot: string | null }) {
  const tz = doctor.clinic.timezone;
  const hourOf = useMemo(() => {
    const f = new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: tz });
    return (iso: string) => Number(f.format(new Date(iso)));
  }, [tz]);
  const firstOpen = doctor.days.find((d) => d.open > 0)?.date ?? doctor.today;
  const [step, setStep] = useState<Step>(1);
  const [direction, setDirection] = useState(1);
  const [serviceId, setServiceId] = useState(doctor.services.length === 1 ? doctor.services[0].id : "");
  const [type, setType] = useState<Type>(doctor.consultationTypes.includes("in_person") ? "in_person" : "online");
  const [day, setDay] = useState(initialDate && doctor.days.some((d) => d.date === initialDate) ? initialDate : firstOpen);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [preselect, setPreselect] = useState(initialSlot);
  const [held, setHeld] = useState<string | null>(null);
  const [reasonChip, setReasonChip] = useState("");
  const [reason, setReason] = useState("");
  const [payMethod, setPayMethod] = useState<PayMethod>(doctor.policy.onlinePayments ? "payhere" : "clinic");
  const [agree, setAgree] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [booked, setBooked] = useState<Booked | null>(null);
  const [reload, setReload] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  const service = doctor.services.find((s) => s.id === serviceId) ?? null;
  const types = (service ? service.consultationTypes : (["in_person", "online"] as Type[])).filter((t) => doctor.consultationTypes.includes(t));
  const price = service?.price ?? 0;

  // Day's open times.
  useEffect(() => {
    let live = true;
    apiFetch<{ data: { slots: Slot[] } }>(`/api/v1/patient/doctors/${doctor.id}/slots?date=${day}`)
      .then((r) => {
        if (!live) return;
        setSlots(r.data.slots);
        if (preselect) {
          const hit = r.data.slots.find((s) => s.id === preselect);
          if (hit) setSlot(hit);
          setPreselect(null);
        }
      })
      .catch(() => live && setSlots([]));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- preselect is consumed once
  }, [doctor.id, day, reload]);

  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [step, booked]);

  const go = (next: Step) => {
    moved.current = true;
    setDirection(next > step ? 1 : -1);
    setStep(next);
    setSubmitted(false);
    setError(null);
  };

  const holdAndContinue = async () => {
    setSubmitted(true);
    if (doctor.services.length > 1 && !serviceId) return document.getElementById("bk-service-first")?.focus();
    if (!slot) return document.getElementById("bk-slots")?.focus();
    setPending(true);
    setError(null);
    try {
      if (held !== slot.id) {
        await apiFetch("/api/v1/slots/hold", { method: "POST", json: { slotId: slot.id } });
        setHeld(slot.id);
      }
      go(2);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError("Someone just booked that time. Please choose another.");
        setSlot(null);
        setReload((n) => n + 1);
      } else setError(message(err));
    } finally {
      setPending(false);
    }
  };

  const confirm = async () => {
    setSubmitted(true);
    if (!agree) return document.getElementById("bk-agree")?.focus();
    if (!slot) return go(1);
    setPending(true);
    setError(null);
    setCheckoutError(null);
    const fullReason = [reasonChip, reason.trim()].filter(Boolean).join(": ");
    const payOnlineNow = price > 0 && doctor.policy.onlinePayments && payMethod === "payhere";
    try {
      const r = await apiFetch<{ data: { _id: string; bookingReference?: string; status: string } }>("/api/v1/appointments", {
        method: "POST",
        json: { slotId: slot.id, ...(serviceId && { serviceId }), consultationType: type, ...(fullReason && { reason: fullReason.slice(0, 1000) }) },
      });
      const created: Booked = {
        id: r.data._id,
        reference: r.data.bookingReference ? r.data.bookingReference.slice(0, 8).toUpperCase() : null,
        status: r.data.status,
      };
      if (payOnlineNow) {
        try {
          await submitPayhereCheckout(r.data._id);
          return;
        } catch (payErr) {
          setCheckoutError(paymentErrorMessage(payErr));
        }
      }
      moved.current = true;
      setBooked(created);
    } catch (err) {
      if (err instanceof ApiError && err.code === "SLOT_TAKEN") {
        setSlot(null);
        setHeld(null);
        setReload((n) => n + 1);
        go(1);
        setError("Sorry, someone booked that time just before you. Please choose another; your other details are kept.");
      } else setError(message(err));
    } finally {
      setPending(false);
    }
  };

  const payOnlineSelected = price > 0 && doctor.policy.onlinePayments && payMethod === "payhere";
  const action: Record<Step, { label: string; onClick: () => void }> = {
    1: { label: "Continue", onClick: holdAndContinue },
    2: { label: "Review booking", onClick: () => go(3) },
    3: { label: payOnlineSelected ? "Confirm and pay online" : "Confirm appointment", onClick: confirm },
  };

  if (booked && slot) {
    return (
      <Success
        booked={booked}
        doctor={doctor}
        slot={slot}
        service={service?.name ?? null}
        price={price}
        type={type}
        checkoutError={checkoutError}
        headingRef={heading}
      />
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="grid gap-8 pb-44 sm:pb-36 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:pb-0">
        <section aria-labelledby="step-heading" className="min-w-0">
          <Stepper step={step} />
          <div className="mt-5 flex min-h-12 items-center gap-1">
            {step > 1 && (
              <Button variant="ghost" size="icon" className="-ml-3" aria-label="Back to previous step" onClick={() => go((step - 1) as Step)}>
                <ChevronLeft className="size-5" />
              </Button>
            )}
            <h1 id="step-heading" ref={heading} tabIndex={-1} className="text-2xl leading-tight font-bold tracking-[-0.02em] outline-none sm:text-[1.75rem]">
              {TITLES[step]}
            </h1>
          </div>

          <AnimatePresence mode="wait" initial={false} custom={direction}>
            <motion.div
              key={step}
              custom={direction}
              variants={{ enter: (d: number) => ({ opacity: 0, x: d * 16 }), center: { opacity: 1, x: 0 }, exit: (d: number) => ({ opacity: 0, x: d * -16 }) }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="mt-6 space-y-6"
            >
              {step === 1 && (
                <>
                  {doctor.services.length > 1 && (
                    <fieldset>
                      <legend className="mb-2 text-base font-semibold">Service</legend>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {doctor.services.map((s, i) => (
                          <label
                            key={s.id}
                            className={cn(
                              "flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                              serviceId === s.id ? "border-2 border-primary bg-brand-soft" : "border-border-strong bg-card hover:bg-accent",
                            )}
                          >
                            <input
                              id={i === 0 ? "bk-service-first" : undefined}
                              type="radio"
                              name="bk-service"
                              className="sr-only"
                              checked={serviceId === s.id}
                              onChange={() => {
                                setServiceId(s.id);
                                const ok = s.consultationTypes.filter((t) => doctor.consultationTypes.includes(t));
                                if (!ok.includes(type) && ok[0]) setType(ok[0]);
                              }}
                            />
                            <span className="min-w-0">
                              <span className="block font-medium break-words">{s.name}</span>
                              <span className="block text-sm text-muted-foreground tabular">{s.durationMinutes} min</span>
                            </span>
                            <span className="shrink-0 text-sm font-semibold tabular">{s.price ? formatMoneyIn(s.price, "LKR") : "Free"}</span>
                          </label>
                        ))}
                      </div>
                      {submitted && !serviceId && <FieldError id="bk-service-error" message="Choose a service." />}
                    </fieldset>
                  )}

                  {types.length > 1 && (
                    <ChoiceCards
                      legend="How would you like to see the doctor?"
                      name="bk-type"
                      value={type}
                      onChange={setType}
                      options={[
                        { value: "in_person" as const, label: "At the clinic", icon: Building2 },
                        { value: "online" as const, label: "Video call", icon: Video },
                      ]}
                    />
                  )}

                  <DayStrip days={doctor.days} today={doctor.today} value={day} onChange={(d) => { setDay(d); setSlot(null); setSlots(null); }} />

                  <div id="bk-slots" tabIndex={-1} className="outline-none">
                    <h2 className="mb-3 text-base font-semibold">
                      Time on <span className="tabular">{formatDayKeyLong(day)}</span>
                    </h2>
                    {slots === null ? (
                      <div className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2" aria-hidden>
                        {Array.from({ length: 8 }, (_, i) => (
                          <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
                        ))}
                      </div>
                    ) : slots.length ? (
                      <div className="space-y-5">
                        {PERIODS.map((p) => {
                          const list = slots.filter((s) => hourOf(s.startsAt) >= p.from && hourOf(s.startsAt) < p.to);
                          if (!list.length) return null;
                          return (
                            <div key={p.id} role="group" aria-labelledby={`period-${p.id}`}>
                              <p className="flex items-center gap-2">
                                <p.icon className="size-4 text-brand" aria-hidden />
                                <span id={`period-${p.id}`} className="text-sm font-semibold">
                                  {p.label}
                                </span>
                                <span className="ml-auto text-xs font-medium text-muted-foreground tabular">{formatCount(list.length)} open</span>
                              </p>
                              <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2">
                                {list.map((s) => {
                                  const on = slot?.id === s.id;
                                  return (
                                    <button
                                      key={s.id}
                                      type="button"
                                      aria-pressed={on}
                                      onClick={() => setSlot(s)}
                                      className={cn(
                                        "flex h-12 items-center justify-center gap-1.5 rounded-lg border text-sm font-medium tracking-[0.005em] tabular focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                                        on ? "border-2 border-primary bg-primary text-primary-foreground" : "border-border-strong bg-card hover:border-brand hover:bg-accent hover:text-accent-foreground",
                                      )}
                                    >
                                      {on && <Check className="size-4" aria-hidden />}
                                      {formatTimeIn(s.startsAt, tz)}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div role="status" className="rounded-xl border border-dashed bg-card px-4 py-8 text-center">
                        <CalendarX2 className="mx-auto size-8 text-muted-foreground" aria-hidden />
                        <p className="mt-3 font-medium">No free times on this day</p>
                        {doctor.days.find((d) => d.open > 0 && d.date > day) && (
                          <Button
                            variant="outline"
                            className="mt-4"
                            onClick={() => {
                              setDay(doctor.days.find((d) => d.open > 0 && d.date > day)!.date);
                              setSlots(null);
                            }}
                          >
                            Show next available day
                          </Button>
                        )}
                      </div>
                    )}
                    {submitted && !slot && <FieldError id="bk-slot-error" message="Choose a time." />}
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  <fieldset>
                    <legend className="mb-2 text-base font-semibold">
                      What is the visit for? <span className="font-normal text-muted-foreground">(optional)</span>
                    </legend>
                    <div className="flex flex-wrap gap-2">
                      {REASONS.map((r) => (
                        <label
                          key={r}
                          className={cn(
                            "inline-flex h-12 cursor-pointer items-center rounded-full border px-4 text-sm font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring pointer-fine:h-10",
                            reasonChip === r ? "border-2 border-primary bg-brand-soft text-primary-strong" : "border-border-strong bg-card hover:bg-accent",
                          )}
                        >
                          <input type="checkbox" className="sr-only" checked={reasonChip === r} onChange={() => setReasonChip(reasonChip === r ? "" : r)} />
                          {r}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <div className="space-y-2">
                    <Label htmlFor="bk-reason">
                      Anything the doctor should know? <span className="font-normal text-muted-foreground">(optional)</span>
                    </Label>
                    <textarea
                      id="bk-reason"
                      rows={4}
                      maxLength={900}
                      value={reason}
                      onChange={(e) => setReason(e.currentTarget.value)}
                      aria-describedby="bk-reason-hint"
                      className="w-full min-w-0 rounded-lg border border-input bg-card px-3.5 py-2.5 text-[1.0625rem] leading-relaxed outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
                    />
                    <p id="bk-reason-hint" className="max-w-[60ch] text-sm text-muted-foreground">
                      Symptoms, how long you&apos;ve had them, or medicines you take. Only your doctor and the clinic see this.
                    </p>
                  </div>
                  <p className="max-w-[60ch] rounded-xl bg-surface-subtle p-3 text-sm text-muted-foreground">
                    Emergency? Don&apos;t wait for an appointment. Call <a href="tel:1990" className="font-semibold text-foreground underline underline-offset-2">1990</a> (Suwa Seriya ambulance) or go to the nearest hospital.
                  </p>
                </>
              )}

              {step === 3 && slot && (
                <>
                  <dl className="divide-y rounded-2xl border bg-card">
                    {(
                      [
                        ["Doctor", doctor.name, 1],
                        ["When", <span key="w" className="tabular">{formatDateTimeIn(slot.startsAt, tz)}</span>, 1],
                        ["Where", type === "online" ? "Video call (the clinic sends you the link)" : `${doctor.clinic.name}${doctor.clinic.address ? `, ${doctor.clinic.address}` : ""}`, 1],
                        ["Service", service ? `${service.name}${price ? ` · ${formatMoneyIn(price, "LKR")}` : ""}` : "Consultation", 1],
                        ["Reason", [reasonChip, reason.trim()].filter(Boolean).join(": ") || "Not given", 2],
                      ] as [string, React.ReactNode, Step][]
                    ).map(([label, value, s]) => (
                      <div key={label} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-4 py-3">
                        <div className="min-w-0">
                          <dt className="text-sm text-muted-foreground">{label}</dt>
                          <dd className="font-medium break-words">{value}</dd>
                        </div>
                        <Button variant="link" className="h-12 px-0 pointer-fine:h-9" onClick={() => go(s)} aria-label={`Change ${label.toLowerCase()}`}>
                          Change
                        </Button>
                      </div>
                    ))}
                  </dl>
                  {price > 0 && (
                    <fieldset className="space-y-3">
                      <legend className="text-base font-semibold">
                        Payment method · <span className="tabular">{formatMoneyIn(price, "LKR")}</span>
                      </legend>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <label
                          className={cn(
                            "flex min-h-16 items-start gap-3 rounded-xl border p-3.5 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                            !doctor.policy.onlinePayments
                              ? "cursor-not-allowed border-border bg-surface-subtle opacity-70"
                              : payMethod === "payhere"
                                ? "cursor-pointer border-2 border-primary bg-brand-soft"
                                : "cursor-pointer border-border-strong bg-card hover:bg-accent",
                          )}
                        >
                          <input
                            type="radio"
                            name="bk-pay-method"
                            value="payhere"
                            className="mt-1 size-5 shrink-0 accent-primary"
                            disabled={!doctor.policy.onlinePayments}
                            checked={doctor.policy.onlinePayments && payMethod === "payhere"}
                            onChange={() => setPayMethod("payhere")}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5 font-medium">
                              <CreditCard className="size-4 shrink-0 text-brand" aria-hidden />
                              Pay online (PayHere)
                            </span>
                            <span className="mt-0.5 block text-sm text-muted-foreground">
                              {doctor.policy.onlinePayments
                                ? "Pay securely now via PayHere. Paid bookings go straight to your doctor."
                                : "Online payments are not enabled yet. Please pay at the clinic."}
                            </span>
                          </span>
                        </label>
                        <label
                          className={cn(
                            "flex min-h-16 cursor-pointer items-start gap-3 rounded-xl border p-3.5 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                            !doctor.policy.onlinePayments || payMethod === "clinic"
                              ? "border-2 border-primary bg-brand-soft"
                              : "border-border-strong bg-card hover:bg-accent",
                          )}
                        >
                          <input
                            type="radio"
                            name="bk-pay-method"
                            value="clinic"
                            className="mt-1 size-5 shrink-0 accent-primary"
                            checked={!doctor.policy.onlinePayments || payMethod === "clinic"}
                            onChange={() => setPayMethod("clinic")}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5 font-medium">
                              <Banknote className="size-4 shrink-0 text-brand" aria-hidden />
                              Pay at the clinic
                            </span>
                            <span className="mt-0.5 block text-sm text-muted-foreground">
                              Pay cash or card at reception before your visit. Reception confirms payment before you see the doctor.
                            </span>
                          </span>
                        </label>
                      </div>
                    </fieldset>
                  )}
                  <section aria-labelledby="bk-cancellation-terms" className="space-y-3 rounded-2xl border bg-surface-subtle p-4 sm:p-5">
                    <h2 id="bk-cancellation-terms" className="flex items-center gap-2 text-base font-semibold">
                      <FileText className="size-5 shrink-0 text-brand" aria-hidden />
                      Cancellation terms
                    </h2>
                    <ul className="max-w-[65ch] list-disc space-y-2 pl-5 text-sm text-muted-foreground">
                      <li>
                        {doctor.policy.cancellationCutoffHours > 0 ? (
                          <>
                            <span className="font-medium text-foreground">Free cancellation and rescheduling:</span> You can cancel or move your appointment online at no charge up to{" "}
                            <span className="font-medium text-foreground tabular">
                              {doctor.policy.cancellationCutoffHours} {doctor.policy.cancellationCutoffHours === 1 ? "hour" : "hours"}
                            </span>{" "}
                            before it starts (until{" "}
                            <span className="font-medium text-foreground tabular">
                              {formatDateTimeIn(new Date(new Date(slot.startsAt).getTime() - doctor.policy.cancellationCutoffHours * 3_600_000), tz)}
                            </span>
                            ).
                          </>
                        ) : (
                          <>
                            <span className="font-medium text-foreground">Free cancellation and rescheduling:</span> You can cancel or move your appointment online at any time before it starts.
                          </>
                        )}
                      </li>
                      {doctor.policy.cancellationCutoffHours > 0 && (
                        <li>
                          <span className="font-medium text-foreground">Late cancellations:</span> Within{" "}
                          <span className="tabular">
                            {doctor.policy.cancellationCutoffHours} {doctor.policy.cancellationCutoffHours === 1 ? "hour" : "hours"}
                          </span>{" "}
                          of your visit, online cancellation closes. Please contact {doctor.clinic.name} directly
                          {doctor.clinic.phone ? (
                            <>
                              {" "}on{" "}
                              <a href={`tel:${doctor.clinic.phone}`} className="font-medium text-primary underline underline-offset-2 tabular">
                                {doctor.clinic.phone}
                              </a>
                            </>
                          ) : null}{" "}
                          if you can no longer attend.
                        </li>
                      )}
                      <li>
                        <span className="font-medium text-foreground">Missed appointments:</span> Please let the clinic know early if you cannot make it so another patient can take the slot. Unattended bookings without notice are recorded as missed.
                      </li>
                      {!doctor.policy.autoConfirm && (
                        <li>
                          <span className="font-medium text-foreground">Confirmation:</span> Online bookings are reviewed and confirmed by {doctor.clinic.name}. We&apos;ll notify you once confirmed.
                        </li>
                      )}
                      {price > 0 && (
                        <li>
                          <span className="font-medium text-foreground">Payment and refunds:</span>{" "}
                          {doctor.policy.onlinePayments
                            ? "You can pay at the clinic or online after booking. Any refund for a pre-paid visit cancelled before the cutoff is handled by the clinic."
                            : "Consultation fees are paid at the clinic on the day of your visit."}
                        </li>
                      )}
                    </ul>
                  </section>
                  <div>
                    <label className="flex min-h-12 cursor-pointer items-start gap-3 py-2">
                      <input id="bk-agree" type="checkbox" checked={agree} onChange={(e) => setAgree(e.currentTarget.checked)} aria-invalid={submitted && !agree ? true : undefined} aria-describedby={submitted && !agree ? "bk-agree-error" : undefined} className="mt-0.5 size-5 shrink-0 accent-primary" />
                      <span>I have checked the booking details and agree to the clinic&apos;s cancellation terms.</span>
                    </label>
                    <FieldError id="bk-agree-error" message={submitted && !agree ? "Please tick the box to confirm you agree to the cancellation terms." : null} />
                  </div>
                </>
              )}
              <FormMessage id="bk-message" error={error} />
            </motion.div>
          </AnimatePresence>
        </section>

        <Summary doctor={doctor} slot={slot} service={service?.name ?? null} price={price} type={type} held={held === slot?.id && step > 1} action={action[step]} pending={pending} />
      </div>
    </MotionConfig>
  );
}

function DayStrip({ days, today, value, onChange }: { days: DoctorProfile["days"]; today: string; value: string; onChange: (d: string) => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const s = scroller.current;
    const el = s?.querySelector<HTMLElement>("[data-selected=true]");
    if (!s || !el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    s.scrollTo({ left: el.offsetLeft - s.clientWidth / 2 + el.clientWidth / 2, behavior: reduce ? "auto" : "smooth" });
  }, [value]);
  const scrollBy = (dir: 1 | -1) => scroller.current?.scrollBy({ left: dir * scroller.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <h2 id="date-label" className="text-base font-semibold">
          Day
        </h2>
        <div className="hidden gap-1 pointer-fine:flex">
          <Button variant="outline" size="icon-sm" aria-label="Earlier days" onClick={() => scrollBy(-1)}>
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="icon-sm" aria-label="Later days" onClick={() => scrollBy(1)}>
            <ChevronRight />
          </Button>
        </div>
      </div>
      <div ref={scroller} role="radiogroup" aria-labelledby="date-label" className="relative -mx-4 mt-3 flex snap-x gap-2 overflow-x-auto scroll-px-4 px-4 py-1 scrollbar-none sm:-mx-1 sm:scroll-px-1 sm:px-1">
        {days.map((d) => {
          const selected = d.date === value;
          const open = d.open > 0;
          const date = new Date(`${d.date}T00:00:00Z`);
          return (
            <label
              key={d.date}
              data-selected={selected}
              className={cn(
                "relative flex h-[4.75rem] w-[4.25rem] shrink-0 cursor-pointer snap-start flex-col items-center justify-center gap-0.5 rounded-xl border has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                selected ? "border-primary bg-primary text-primary-foreground" : open ? "border-border-strong bg-card hover:border-brand hover:bg-accent" : "border-border bg-surface-subtle text-status-booked-fg",
              )}
            >
              <input type="radio" name="bk-day" value={d.date} checked={selected} onChange={() => onChange(d.date)} className="sr-only" aria-label={`${formatDayKeyLong(d.date)}${open ? `, ${d.open} free` : ", fully booked"}`} />
              <span className="text-xs font-medium" aria-hidden>
                {d.date === today ? "Today" : dayShort.format(date)}
              </span>
              <span className="text-xl leading-none font-semibold tabular" aria-hidden>
                {dayNum.format(date)}
              </span>
              <span className="text-xs" aria-hidden>
                {monthShort.format(date)}
              </span>
              {open && !selected && <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-available" aria-hidden />}
            </label>
          );
        })}
      </div>
    </div>
  );
}

function Summary({ doctor, slot, service, price, type, held, action, pending }: { doctor: DoctorProfile; slot: Slot | null; service: string | null; price: number; type: Type; held: boolean; action: { label: string; onClick: () => void }; pending: boolean }) {
  const tz = doctor.clinic.timezone;
  const when = slot ? formatDateTimeIn(slot.startsAt, tz) : "Choose a time";
  const button = (
    <Button size="lg" onClick={action.onClick} disabled={pending} className="w-full sm:w-auto lg:w-full">
      {pending && <Loader size="sm" label="Please wait" className="text-current" />}
      {action.label}
    </Button>
  );
  return (
    <>
      <aside aria-label="Your booking" className="sticky top-20 hidden space-y-4 rounded-2xl border bg-card p-6 lg:block">
        <h2 className="text-base font-semibold">Your booking</h2>
        <dl className="space-y-3 text-sm">
          <div className="flex gap-2">
            <dt>
              <Stethoscope className="mt-0.5 size-4 text-brand" aria-hidden />
              <span className="sr-only">Doctor</span>
            </dt>
            <dd>
              <span className="block font-medium">{doctor.name}</span>
              <span className="text-muted-foreground">{doctor.specializations.join(", ")}</span>
            </dd>
          </div>
          <div className="flex gap-2">
            <dt>
              {type === "online" ? <Video className="mt-0.5 size-4 text-brand" aria-hidden /> : <Building2 className="mt-0.5 size-4 text-brand" aria-hidden />}
              <span className="sr-only">Where</span>
            </dt>
            <dd>{type === "online" ? "Video call" : doctor.clinic.name}</dd>
          </div>
          <div className="flex gap-2">
            <dt>
              <Clock className="mt-0.5 size-4 text-brand" aria-hidden />
              <span className="sr-only">When</span>
            </dt>
            <dd className="font-medium tabular">{when}</dd>
          </div>
          <div className="flex gap-2">
            <dt>
              <UserRound className="mt-0.5 size-4 text-brand" aria-hidden />
              <span className="sr-only">Service</span>
            </dt>
            <dd>
              {service ?? "Consultation"}
              {price > 0 && <span className="text-muted-foreground tabular"> · {formatMoneyIn(price, "LKR")}</span>}
            </dd>
          </div>
        </dl>
        {held && <p className="rounded-lg bg-status-pend-bg p-2 text-sm text-status-pend-fg">We&apos;re holding this time for you for 5 minutes.</p>}
        {button}
      </aside>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 px-4 pt-3 pb-safe shadow-[0_-4px_16px_rgb(15_23_42/0.06)] backdrop-blur sm:px-6 lg:hidden">
        <div className="mx-auto flex max-w-screen-2xl flex-col gap-2 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="min-w-0 text-sm" aria-live="polite">
            <span className="block truncate font-medium">{doctor.name}</span>
            <span className="block truncate text-muted-foreground tabular">
              {when}
              {held && " · held for 5 min"}
            </span>
          </p>
          {button}
        </div>
      </div>
    </>
  );
}

function Success({ booked, doctor, slot, service, price, type, checkoutError, headingRef }: { booked: Booked; doctor: DoctorProfile; slot: Slot; service: string | null; price: number; type: Type; checkoutError: string | null; headingRef: React.Ref<HTMLHeadingElement> }) {
  const tz = doctor.clinic.timezone;
  const pending = booked.status === "pending";
  return (
    <section aria-labelledby="done" className="mx-auto max-w-xl space-y-6 pb-8">
      <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", bounce: 0.2, duration: 0.4 }} className="flex justify-center">
        <CircleCheck className="size-14 text-status-avail-fg" aria-hidden />
      </motion.div>
      <div className="text-center">
        <h1 id="done" ref={headingRef} tabIndex={-1} className="text-2xl leading-tight font-bold tracking-[-0.02em] outline-none sm:text-[1.75rem]">
          {pending ? "Booking sent" : "You're booked"}
        </h1>
        <p className="mt-1 text-muted-foreground">{pending ? "The clinic will confirm it soon. We'll let you know." : "We've sent you the details. See you then."}</p>
      </div>
      <dl className="divide-y rounded-2xl border bg-card">
        {(
          [
            ["Doctor", doctor.name],
            ["When", <span key="w" className="tabular">{formatDateTimeIn(slot.startsAt, tz)}</span>],
            ["Where", type === "online" ? "Video call" : doctor.clinic.name],
            ["Service", service ? `${service}${price ? ` · ${formatMoneyIn(price, "LKR")}` : ""}` : "Consultation"],
            ["Status", <StatusBadge key="s" status={pending ? "pending" : "confirmed"}>{pending ? "Waiting for the clinic" : "Confirmed"}</StatusBadge>],
            ["Reference", booked.reference ? <span key="r" className="font-mono">{booked.reference}</span> : "-"],
          ] as [string, React.ReactNode][]
        ).map(([label, value]) => (
          <div key={label} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3 px-4 py-3">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="min-w-0 font-medium break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <AppointmentQr appointmentId={booked.id} reference={booked.reference} />
      {price > 0 && (
        <div className="space-y-2 rounded-2xl border border-dashed border-status-pend-border bg-status-pend-bg/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">Payment due · <span className="tabular">{formatMoneyIn(price, "LKR")}</span></p>
            <StatusBadge status="pending">Unpaid</StatusBadge>
          </div>
          <p className="text-sm text-muted-foreground">
            {doctor.policy.onlinePayments
              ? "Pay online with PayHere so your visit appears straight on your doctor's list, or pay at reception when you arrive."
              : "Please check in and pay at reception before seeing your doctor."}
          </p>
          {checkoutError && (
            <p role="alert" className="text-sm text-status-canc-fg">
              {checkoutError}
            </p>
          )}
          {doctor.policy.onlinePayments && <PayNowButton appointmentId={booked.id} amount={price} className="mt-1 w-full sm:w-auto" />}
        </div>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        <AddToCalendar
          title={`${service ?? "Appointment"} with ${doctor.name}`}
          startsAt={slot.startsAt}
          endsAt={slot.endsAt}
          location={type === "online" ? "Video visit" : [doctor.clinic.name, doctor.clinic.address].filter(Boolean).join(", ")}
          details={`MediLink booking ${booked.reference ?? ""}`.trim()}
          reference={booked.reference ?? booked.id}
          className="w-full"
        />
        {type === "in_person" ? (
          <a href={directionsUrl(doctor.clinic)} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: "outline" }), "w-full")}>
            <MapPin aria-hidden />
            Directions
            <span className="sr-only"> (opens Google Maps)</span>
          </a>
        ) : null}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Link href={`/patient/appointments/${booked.id}`} className={cn(buttonVariants({ size: "lg" }), "w-full")}>
          View appointment
        </Link>
        <Link href="/patient" className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "w-full")}>
          Back to home
        </Link>
      </div>
    </section>
  );
}
