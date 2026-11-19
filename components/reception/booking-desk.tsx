"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CalendarCheck, CalendarDays, CircleCheck, Footprints, MonitorSmartphone, Phone, Printer, Search, Stethoscope, UserPlus, UserRound, Video, X, Zap } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { FormMessage } from "@/components/auth/form-message";
import { ChoiceCards } from "@/components/forms/choice-cards";
import { DateOfBirthInput, EMPTY_DATE, dateOfBirthFirstId, toIsoDate, type DateParts } from "@/components/forms/date-of-birth-input";
import { FieldError } from "@/components/forms/field-error";
import { isValidNic } from "@/lib/identity";
import { Button, buttonVariants } from "@/components/ui/button";
import { DateField } from "@/components/forms/date-time-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatCount, formatDayKeyLong, formatMoneyIn } from "@/lib/format";
import { formatDateTimeIn, formatDayIn, formatTimeIn } from "@/lib/format-zoned";
import type { BookingOptions, FreeSlot } from "./types";

// Book at the front desk (RC-4): patient, how they're booking (walk-in, phone, at the desk),
// service and visit type, doctor ("any" is allowed), then a time: the next free times across
// doctors, or a day with one doctor's open times. Walk-ins get the next free time; the desk never
// overbooks. A chat (?conversation=) books through it, so the chat is linked to the appointment.
// POST /appointments or /conversations/:id/convert-to-booking. A taken slot reloads the times.

type Patient = { id: string; name: string; patientId: string | null; mobile: string | null; linked: boolean };
type Source = "walk_in" | "phone" | "reception";
type Type = "in_person" | "online";
type Booked = { id: string; reference: string | null; startsAt: string; doctor: string; service: string | null; price: number; patient: string };
type SearchHit = { _id: string; name: string; patientId?: string | null; mobile?: string | null; linkedToClinic?: boolean; isActive?: boolean };

const SOURCES = [
  { value: "walk_in" as const, label: "Walk-in", icon: Footprints },
  { value: "phone" as const, label: "Phone call", icon: Phone },
  { value: "reception" as const, label: "At the desk", icon: MonitorSmartphone },
];
const message = (err: unknown) => (err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");

export function BookingDesk({ options, initialPatient, conversationId }: { options: BookingOptions; initialPatient: Patient | null; conversationId: string | null }) {
  const tz = options.timezone;
  const [patient, setPatient] = useState<Patient | null>(initialPatient);
  const [source, setSource] = useState<Source | "">(conversationId ? "reception" : "");
  const [serviceId, setServiceId] = useState(options.services.length === 1 ? options.services[0].id : "");
  const [type, setType] = useState<Type>("in_person");
  const [doctorId, setDoctorId] = useState("any");
  const [day, setDay] = useState(options.today);
  const [slot, setSlot] = useState<FreeSlot | null>(null);
  const [reason, setReason] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [booked, setBooked] = useState<Booked | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const doneRef = useRef<HTMLHeadingElement>(null);

  const service = options.services.find((s) => s.id === serviceId) ?? null;
  const types: Type[] = service ? service.consultationTypes : ["in_person", "online"];
  const doctors = useMemo(
    () => options.doctors.filter((d) => d.consultationTypes.includes(type) && (!serviceId || d.serviceIds.includes(serviceId))),
    [options.doctors, serviceId, type],
  );
  const doctor = doctors.find((d) => d.id === doctorId) ?? null;

  useEffect(() => {
    if (booked) doneRef.current?.focus();
  }, [booked]);

  const missing = {
    patient: !patient ? "Choose the patient first." : null,
    source: !source ? "Choose how they're booking." : null,
    service: options.services.length > 0 && !serviceId ? "Choose a service." : null,
    slot: !slot ? "Choose a time." : null,
  };
  const firstMissing = (Object.keys(missing) as (keyof typeof missing)[]).find((k) => missing[k]);

  const book = async () => {
    setSubmitted(true);
    if (firstMissing) {
      document.getElementById(`bk-${firstMissing}`)?.scrollIntoView({ block: "center" });
      document.getElementById(`bk-${firstMissing}`)?.focus();
      return;
    }
    setPending(true);
    setError(null);
    const json = {
      slotId: slot!.id,
      patientId: patient!.id,
      ...(serviceId && { serviceId }),
      consultationType: type,
      bookingSource: source,
      ...(reason.trim() && { reason: reason.trim() }),
    };
    try {
      const result = conversationId
        ? await apiFetch<{ data: { appointment: { _id: string; bookingReference?: string; startsAt: string } } }>(`/api/v1/conversations/${conversationId}/convert-to-booking`, { method: "POST", json }).then((r) => r.data.appointment)
        : await apiFetch<{ data: { _id: string; bookingReference?: string; startsAt: string } }>("/api/v1/appointments", { method: "POST", json }).then((r) => r.data);
      setBooked({
        id: result._id,
        reference: result.bookingReference ? result.bookingReference.slice(0, 8).toUpperCase() : null,
        startsAt: slot!.startsAt,
        doctor: slot!.doctor.name,
        service: service?.name ?? null,
        price: service?.price ?? 0,
        patient: patient!.name,
      });
      toast.success("Appointment booked", { description: `${patient!.name} · ${formatDateTimeIn(slot!.startsAt, tz)}` });
    } catch (err) {
      if (err instanceof ApiError && err.code === "SLOT_TAKEN") {
        setError("Someone just booked that time. Choose another one below.");
        setSlot(null);
        setReloadKey((k) => k + 1);
      } else setError(message(err));
    } finally {
      setPending(false);
    }
  };

  const reset = () => {
    setBooked(null);
    setSlot(null);
    setReason("");
    setSubmitted(false);
    setError(null);
    setReloadKey((k) => k + 1);
    if (!initialPatient) setPatient(null);
  };

  if (booked) {
    return (
      <section aria-labelledby="bk-done" className="mx-auto max-w-xl space-y-6 rounded-2xl border bg-card p-4 text-center sm:p-6">
        <CircleCheck className="mx-auto size-12 text-status-avail-fg" aria-hidden />
        <div>
          <h2 id="bk-done" ref={doneRef} tabIndex={-1} className="text-2xl font-bold tracking-[-0.02em] outline-none">
            Booked for {booked.patient}
          </h2>
          <p className="mt-1 text-muted-foreground">They&apos;ll get a confirmation with the details.</p>
        </div>
        <dl className="divide-y rounded-xl border text-left">
          {[
            ["When", <span key="w" className="tabular">{formatDateTimeIn(booked.startsAt, tz)}</span>],
            ["Doctor", booked.doctor],
            ["Service", booked.service ? `${booked.service}${booked.price ? ` · ${formatMoneyIn(booked.price, options.currency)}` : ""}` : "Consultation"],
            ["Reference", booked.reference ? <span key="r" className="font-mono">{booked.reference}</span> : "-"],
          ].map(([label, value]) => (
            <div key={String(label)} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3 px-4 py-2.5">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="min-w-0 break-words">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="grid gap-2 sm:grid-cols-2">
          <a href={`/reception/slip/${booked.id}`} target="_blank" rel="noopener" className={cn(buttonVariants({ size: "lg" }), "w-full")}>
            <Printer aria-hidden />
            Print slip
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          <Button variant="outline" size="lg" onClick={reset}>
            <CalendarCheck aria-hidden />
            Book another
          </Button>
        </div>
        {booked.price > 0 && <p className="text-sm text-muted-foreground">Take the payment from the appointment on Today or Appointments.</p>}
        <Link href="/reception" className="inline-flex h-12 items-center text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring">
          Back to today
        </Link>
      </section>
    );
  }

  return (
    <div className="grid items-start gap-6 pb-44 sm:pb-36 lg:grid-cols-[minmax(0,1fr)_22rem] lg:pb-0">
      <div className="min-w-0 space-y-6">
        <Step n={1} title="Patient" id="bk-patient-title">
          {patient ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-primary bg-brand-soft p-3">
              <span className="min-w-0">
                <span className="block font-semibold break-words">{patient.name}</span>
                <span className="block text-sm text-muted-foreground">
                  {patient.patientId && <span className="font-mono text-xs">{patient.patientId}</span>}
                  {patient.mobile && <span className="tabular"> · {patient.mobile}</span>}
                </span>
              </span>
              {!conversationId && (
                <Button variant="ghost" onClick={() => setPatient(null)}>
                  <X aria-hidden />
                  Change patient
                </Button>
              )}
            </div>
          ) : (
            <PatientPicker onPick={setPatient} invalid={submitted ? missing.patient : null} />
          )}
        </Step>

        <Step n={2} title="How are they booking?" id="bk-source-title">
          <div id="bk-source" tabIndex={-1} className="outline-none">
            <ChoiceCards legend="Booked by" name="bk-source" options={SOURCES} value={source} onChange={setSource} columns={3} />
          </div>
          {submitted && missing.source && <p className="text-sm text-status-canc-fg">{missing.source}</p>}
          {source === "walk_in" && <p className="text-sm text-muted-foreground">Walk-ins take the next free time, so nobody already booked waits longer.</p>}
        </Step>

        <Step n={3} title="Service and visit" id="bk-service-title">
          {options.services.length ? (
            <fieldset id="bk-service" tabIndex={-1} className="outline-none">
              <legend className="mb-2 text-sm font-medium">Service</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {options.services.map((s) => (
                  <label
                    key={s.id}
                    className={cn(
                      "flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                      serviceId === s.id ? "border-2 border-primary bg-brand-soft" : "border-border-strong bg-card hover:bg-accent",
                    )}
                  >
                    <input
                      type="radio"
                      name="bk-service"
                      className="sr-only"
                      checked={serviceId === s.id}
                      onChange={() => {
                        setServiceId(s.id);
                        if (!s.consultationTypes.includes(type)) setType(s.consultationTypes[0]);
                        setSlot(null);
                      }}
                    />
                    <span className="min-w-0">
                      <span className="block font-medium break-words">{s.name}</span>
                      <span className="block text-sm text-muted-foreground tabular">{s.durationMinutes} min</span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold tabular">{s.price ? formatMoneyIn(s.price, options.currency) : "Free"}</span>
                  </label>
                ))}
              </div>
              {submitted && missing.service && <p className="mt-2 text-sm text-status-canc-fg">{missing.service}</p>}
            </fieldset>
          ) : (
            <p className="text-sm text-muted-foreground">This clinic has no services set up, so this is booked as a consultation.</p>
          )}
          {types.length > 1 && (
            <ChoiceCards
              legend="Visit"
              name="bk-type"
              options={[
                { value: "in_person" as const, label: "In person", icon: UserRound },
                { value: "online" as const, label: "Video", icon: Video },
              ]}
              value={type}
              onChange={(next) => {
                setType(next);
                setSlot(null);
              }}
            />
          )}
        </Step>

        <Step n={4} title="Doctor and time" id="bk-slot-title">
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Doctor</legend>
            {doctors.length ? (
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {[{ id: "any", name: "Any doctor", specializations: ["First free time"] }, ...doctors].map((d) => (
                  <label
                    key={d.id}
                    className={cn(
                      "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                      doctorId === d.id ? "border-2 border-primary bg-brand-soft" : "border-border-strong bg-card hover:bg-accent",
                    )}
                  >
                    <input
                      type="radio"
                      name="bk-doctor"
                      className="sr-only"
                      checked={doctorId === d.id}
                      onChange={() => {
                        setDoctorId(d.id);
                        setSlot(null);
                      }}
                    />
                    {d.id === "any" ? <Zap className="size-5 shrink-0 text-brand" aria-hidden /> : <Stethoscope className="size-5 shrink-0 text-brand" aria-hidden />}
                    <span className="min-w-0">
                      <span className="block font-medium break-words">{d.name}</span>
                      {d.specializations.length > 0 && <span className="block truncate text-sm text-muted-foreground">{d.specializations.join(", ")}</span>}
                    </span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No doctor here offers this {type === "online" ? "as a video visit" : "service in person"}. Choose another service or visit type.</p>
            )}
          </fieldset>

          {doctors.length > 0 && (
            <div id="bk-slot" tabIndex={-1} className="space-y-4 outline-none">
              <NextFree
                key={`next-${serviceId}-${type}-${doctorId}-${reloadKey}`}
                serviceId={serviceId}
                type={type}
                doctorId={doctorId === "any" ? null : doctorId}
                tz={tz}
                selected={slot}
                onPick={setSlot}
              />
              {doctor && source !== "walk_in" && (
                <DaySlots key={`day-${doctor.id}-${day}-${reloadKey}`} doctor={doctor} day={day} today={options.today} onDay={setDay} tz={tz} selected={slot} onPick={setSlot} />
              )}
              {submitted && missing.slot && <p className="text-sm text-status-canc-fg">{missing.slot}</p>}
            </div>
          )}
        </Step>

        <Step n={5} title="Note for the doctor" id="bk-note-title" optional>
          <Label htmlFor="bk-reason" className="sr-only">
            Note for the doctor
          </Label>
          <textarea
            id="bk-reason"
            rows={2}
            maxLength={1000}
            value={reason}
            onChange={(e) => setReason(e.currentTarget.value)}
            placeholder="e.g. Follow-up for blood pressure"
            className="w-full min-w-0 rounded-lg border border-input bg-card px-3.5 py-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          />
        </Step>
      </div>

      <Summary
        patient={patient}
        service={service ? `${service.name}${service.price ? ` · ${formatMoneyIn(service.price, options.currency)}` : ""}` : null}
        type={type}
        slot={slot}
        tz={tz}
        source={SOURCES.find((s) => s.value === source)?.label ?? null}
        pending={pending}
        error={error}
        onBook={book}
      />
    </div>
  );
}

function Step({ n, title, id, optional, children }: { n: number; title: string; id: string; optional?: boolean; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
      <h2 id={id} className="flex items-center gap-3 text-base font-semibold">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-primary tabular" aria-hidden>
          {n}
        </span>
        {title}
        {optional && <span className="font-normal text-muted-foreground">(optional)</span>}
      </h2>
      {children}
    </section>
  );
}

function PatientPicker({ onPick, invalid }: { onPick: (p: Patient) => void; invalid: string | null }) {
  const [term, setTerm] = useState("");
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A patient not yet at this clinic (found by name elsewhere in MediLink) is confirmed with their
  // NIC and date of birth before they can be booked. Confirming links them to this clinic.
  const [confirming, setConfirming] = useState<SearchHit | null>(null);

  useEffect(() => {
    const q = term.trim();
    if (q.length < 2) {
      const clear = setTimeout(() => setHits(null), 0);
      return () => clearTimeout(clear);
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await apiFetch<{ data: { items: SearchHit[] } }>(`/api/v1/patients/search?search=${encodeURIComponent(q)}`);
        setHits(result.data.items.filter((p) => p.isActive !== false).slice(0, 8));
      } catch (err) {
        setError(message(err));
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [term]);

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <Label htmlFor="bk-patient">Find the patient</Label>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            id="bk-patient"
            type="search"
            autoComplete="off"
            value={term}
            onChange={(e) => setTerm(e.currentTarget.value)}
            placeholder="Name, Patient ID, phone or NIC"
            className="pl-11"
            aria-invalid={invalid ? true : undefined}
            aria-describedby={invalid ? "bk-patient-error" : undefined}
          />
        </div>
        {invalid && (
          <p id="bk-patient-error" className="text-sm text-status-canc-fg">
            {invalid}
          </p>
        )}
      </div>
      <div aria-live="polite" aria-busy={loading}>
        {loading && <Loader size="sm" label="Searching" />}
        {error && <p className="text-sm text-status-canc-fg">{error}</p>}
        {hits && !loading && (
          <>
            <p className="sr-only">{hits.length ? `${formatCount(hits.length)} patients found` : "No patient found"}</p>
            {hits.length ? (
              <ul className="divide-y rounded-xl border">
                {hits.map((h) => (
                  <li key={h._id}>
                    <button
                      type="button"
                      onClick={() =>
                        h.linkedToClinic === false
                          ? setConfirming(h)
                          : onPick({ id: h._id, name: h.name, patientId: h.patientId ?? null, mobile: h.mobile ?? null, linked: true })
                      }
                      aria-expanded={h.linkedToClinic === false ? confirming?._id === h._id : undefined}
                      className="flex min-h-14 w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                    >
                      <span className="min-w-0">
                        <span className="block font-medium break-words">{h.name}</span>
                        <span className="block text-sm text-muted-foreground">
                          {h.patientId && <span className="font-mono text-xs">{h.patientId}</span>}
                          {h.mobile && <span className="tabular"> · {h.mobile}</span>}
                          {h.linkedToClinic === false && " · Not at this clinic yet"}
                        </span>
                      </span>
                      <span className="shrink-0 text-sm font-medium text-primary">{h.linkedToClinic === false ? "Confirm identity" : "Choose"}</span>
                    </button>
                    {confirming?._id === h._id && (
                      <ConfirmIdentity
                        hit={h}
                        onCancel={() => setConfirming(null)}
                        onConfirmed={(p) => {
                          setConfirming(null);
                          onPick(p);
                        }}
                      />
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed p-3">
                <p className="text-sm text-muted-foreground">No patient found.</p>
                <Link href={`/reception/patients/new?search=${encodeURIComponent(term.trim())}`} className={buttonVariants({ variant: "outline" })}>
                  <UserPlus aria-hidden />
                  Register a new patient
                </Link>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function ConfirmIdentity({ hit, onCancel, onConfirmed }: { hit: SearchHit; onCancel: () => void; onConfirmed: (p: Patient) => void }) {
  const [nic, setNic] = useState("");
  const [dob, setDob] = useState<DateParts>(EMPTY_DATE);
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const prefix = `bk-id-${hit._id}`;
  const errors = submitted
    ? { ...(!isValidNic(nic) && { nic: "Enter the NIC from the card: 9 digits with V or X, or 12 digits." }), ...(!toIsoDate(dob) && { dob: "Enter a real date of birth, e.g. 04 / 09 / 1986." }) }
    : {};

  useEffect(() => {
    document.getElementById(`${prefix}-nic`)?.focus();
  }, [prefix]);

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!isValidNic(nic)) return document.getElementById(`${prefix}-nic`)?.focus();
    if (!toIsoDate(dob)) return document.getElementById(dateOfBirthFirstId(`${prefix}-dob`))?.focus();
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<{ data: { id: string; name: string; patientId: string | null; mobile: string | null; isActive: boolean } }>(
        `/api/v1/clinic/patients/${hit._id}/verify-identity`,
        { method: "POST", json: { nic: nic.trim(), dateOfBirth: toIsoDate(dob) } },
      );
      if (!result.data.isActive) return setError("This patient's account is deactivated. Ask a clinic admin to reactivate it.");
      toast.success("Identity confirmed", { description: `${result.data.name} is now a patient of this clinic.` });
      onConfirmed({ id: result.data.id, name: result.data.name, patientId: result.data.patientId, mobile: result.data.mobile, linked: true });
    } catch (err) {
      setError(message(err));
    } finally {
      setPending(false);
    }
  };

  // A div, not a nested form: the picker can sit inside other forms later.
  return (
    <div className="space-y-4 border-t bg-surface-subtle px-3 py-4" onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT" && void confirm(e)}>
      <p className="max-w-[55ch] text-sm text-muted-foreground">
        {hit.name} hasn&apos;t visited this clinic yet. Check their NIC card and enter the number and date of birth.
      </p>
      <div className="space-y-2">
        <Label htmlFor={`${prefix}-nic`}>NIC number</Label>
        <Input
          id={`${prefix}-nic`}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={nic}
          onChange={(e) => setNic(e.currentTarget.value.toUpperCase())}
          aria-invalid={errors.nic ? true : undefined}
          aria-describedby={errors.nic ? `${prefix}-nic-error` : undefined}
          className="tabular sm:max-w-72"
        />
        <FieldError id={`${prefix}-nic-error`} message={errors.nic} />
      </div>
      <div>
        <DateOfBirthInput idPrefix={`${prefix}-dob`} value={dob} onChange={setDob} errorId={`${prefix}-dob-error`} invalid={!!errors.dob} autoCompleteOff />
        <FieldError id={`${prefix}-dob-error`} message={errors.dob} />
      </div>
      <FormMessage id={`${prefix}-message`} error={error} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
        <Button type="button" onClick={confirm} disabled={pending}>
          {pending && <Loader size="sm" label="Checking" className="text-current" />}
          Confirm and choose
        </Button>
      </div>
    </div>
  );
}

function SlotButton({ s, selected, onPick, tz, showDoctor }: { s: FreeSlot; selected: FreeSlot | null; onPick: (s: FreeSlot) => void; tz: string; showDoctor?: boolean }) {
  const on = selected?.id === s.id;
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => onPick(s)}
      className={cn(
        "flex min-h-12 min-w-[6.5rem] flex-col items-center justify-center rounded-lg border px-3 py-1.5 text-sm font-medium tabular focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        on ? "border-2 border-primary bg-primary text-primary-foreground" : "border-border-strong bg-card hover:border-brand hover:bg-accent",
      )}
    >
      <span>{showDoctor ? formatDateTimeIn(s.startsAt, tz) : formatTimeIn(s.startsAt, tz)}</span>
      {showDoctor && <span className={cn("text-xs font-normal", on ? "text-primary-foreground" : "text-muted-foreground")}>{s.doctor.name}</span>}
    </button>
  );
}

function NextFree({ serviceId, type, doctorId, tz, selected, onPick }: { serviceId: string; type: Type; doctorId: string | null; tz: string; selected: FreeSlot | null; onPick: (s: FreeSlot) => void }) {
  const [slots, setSlots] = useState<FreeSlot[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      const q = new URLSearchParams({ type, limit: "6", ...(serviceId && { serviceId }), ...(doctorId && { doctorId }) });
      const result = await apiFetch<{ data: { slots: FreeSlot[] } }>(`/api/v1/clinic/slots/next?${q}`);
      setSlots(result.data.slots);
    } catch (err) {
      setError(message(err));
      setSlots([]);
    }
  }, [serviceId, type, doctorId]);
  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <div className="space-y-2">
      <h3 className="flex items-center gap-2 text-sm font-medium">
        <Zap className="size-4 text-brand" aria-hidden />
        Next free times
      </h3>
      {slots === null ? (
        <Loader size="sm" label="Finding free times" />
      ) : slots.length ? (
        <div className="flex flex-wrap gap-2">
          {slots.map((s) => (
            <SlotButton key={s.id} s={s} selected={selected} onPick={onPick} tz={tz} showDoctor />
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{error ?? "No free times in the next 2 weeks. Try another doctor or visit type."}</p>
      )}
    </div>
  );
}

function DaySlots({ doctor, day, today, onDay, tz, selected, onPick }: { doctor: { id: string; name: string }; day: string; today: string; onDay: (d: string) => void; tz: string; selected: FreeSlot | null; onPick: (s: FreeSlot) => void }) {
  const [slots, setSlots] = useState<FreeSlot[] | null>(null);
  useEffect(() => {
    let live = true;
    apiFetch<{ data: { slots: { id: string; startsAt: string; endsAt: string }[] } }>(`/api/v1/clinic/slots?doctorId=${doctor.id}&date=${day}`)
      .then((r) => live && setSlots(r.data.slots.map((s) => ({ ...s, doctor }))))
      .catch(() => live && setSlots([]));
    return () => {
      live = false;
    };
  }, [doctor, day]);

  return (
    <div className="space-y-2 border-t pt-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label htmlFor="bk-day" className="flex items-center gap-2">
            <CalendarDays className="size-4 text-brand" aria-hidden />
            Or pick a day with {doctor.name}
          </Label>
          <DateField id="bk-day" min={today} value={day} onValueChange={(value) => value && onDay(value)} className="w-48 tabular" />
        </div>
      </div>
      <p className="text-sm text-muted-foreground tabular">{formatDayKeyLong(day)}</p>
      {slots === null ? (
        <Loader size="sm" label="Loading open times" />
      ) : slots.length ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2">
          {slots.map((s) => (
            <SlotButton key={s.id} s={s} selected={selected} onPick={onPick} tz={tz} />
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No open times with {doctor.name} that day.</p>
      )}
    </div>
  );
}

function Summary({
  patient,
  service,
  type,
  slot,
  tz,
  source,
  pending,
  error,
  onBook,
}: {
  patient: Patient | null;
  service: string | null;
  type: Type;
  slot: FreeSlot | null;
  tz: string;
  source: string | null;
  pending: boolean;
  error: string | null;
  onBook: () => void;
}) {
  const action = (
    <Button size="lg" onClick={onBook} disabled={pending} className="w-full sm:w-auto lg:w-full">
      {pending ? <Loader size="sm" label="Booking" className="text-current" /> : <CalendarCheck aria-hidden />}
      Confirm appointment
    </Button>
  );
  const when = slot ? `${formatDayIn(slot.startsAt, tz)} · ${formatTimeIn(slot.startsAt, tz)}` : "Choose a time";
  return (
    <>
      {/* Sidebar on large screens. */}
      <aside aria-label="Booking summary" className="sticky top-20 hidden space-y-4 rounded-2xl border bg-card p-6 lg:block">
        <h2 className="text-base font-semibold">Summary</h2>
        <dl className="space-y-3 text-sm">
          <div>
            <dt className="text-muted-foreground">Patient</dt>
            <dd className="font-medium break-words">{patient?.name ?? "Not chosen"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Service</dt>
            <dd className="font-medium">
              {service ?? "Consultation"}
              {type === "online" && " · Video"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">When</dt>
            <dd className="font-medium tabular">{when}</dd>
            {slot && <dd className="text-muted-foreground">{slot.doctor.name}</dd>}
          </div>
          <div>
            <dt className="text-muted-foreground">Booked by</dt>
            <dd className="font-medium">{source ?? "Not chosen"}</dd>
          </div>
        </dl>
        <FormMessage id="bk-message" error={error} />
        {action}
      </aside>
      {/* Bottom bar below lg, in the thumb zone. */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 px-4 pt-3 pb-safe shadow-[0_-4px_16px_rgb(15_23_42/0.06)] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-screen-2xl flex-col gap-2 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="min-w-0 text-sm" aria-live="polite">
            <span className="block truncate font-medium">{patient?.name ?? "No patient chosen"}</span>
            <span className="block truncate text-muted-foreground tabular">
              {when}
              {slot && ` · ${slot.doctor.name}`}
            </span>
          </p>
          {error && (
            <p role="alert" className="text-sm text-status-canc-fg sm:hidden">
              {error}
            </p>
          )}
          {action}
        </div>
        {error && (
          <p role="alert" className="mx-auto hidden max-w-screen-2xl pb-3 text-sm text-status-canc-fg sm:block">
            {error}
          </p>
        )}
      </div>
    </>
  );
}
