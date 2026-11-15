"use client";

import { useMemo, useState } from "react";
import { Building2, CircleCheck, Video } from "lucide-react";
import { cn } from "cn";
import { DateStrip, DateStripSkeleton } from "@/components/booking/date-strip";
import { SlotPicker, SlotPickerSkeleton } from "@/components/booking/slot-picker";
import { EMPTY_PATIENT, StepDetails, type PatientDetails } from "@/components/booking/step-details";
import { StepReview } from "@/components/booking/step-review";
import { Stepper } from "@/components/booking/stepper";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { doctor, getBookingDays, type VisitType } from "@/lib/clinic-data";
import { formatMinutes, formatMoney, formatShortDate } from "@/lib/format";
import { useNow } from "@/lib/use-now";

// Interactive parts of the components preview: everything that needs state or the client clock.

export function StepperDemo() {
  const [step, setStep] = useState(2);
  return (
    <div className="space-y-4">
      <Stepper step={step} />
      <div className="flex flex-wrap gap-2">
        {[1, 2, 3].map((n) => (
          <Button key={n} variant={n === step ? "default" : "outline"} onClick={() => setStep(n)} aria-pressed={n === step}>
            Step {n}
          </Button>
        ))}
      </div>
    </div>
  );
}

export function DateSlotDemo() {
  const now = useNow();
  const days = useMemo(() => (now === null ? null : getBookingDays(now)), [now]);
  const [dayKey, setDayKey] = useState<string | null>(null);
  const [slot, setSlot] = useState<number | null>(null);

  if (!days) {
    return (
      <div className="space-y-6">
        <DateStripSkeleton />
        <SlotPickerSkeleton />
      </div>
    );
  }

  const day = days.find((d) => d.key === dayKey) ?? days.find((d) => d.slots.some((s) => s.available)) ?? days[0];
  const nextOpen = days.find((d) => d.date > day.date && d.slots.some((s) => s.available));

  return (
    <div className="space-y-6">
      <DateStrip
        days={days}
        selectedKey={day.key}
        onSelect={(k) => {
          setDayKey(k);
          setSlot(null);
        }}
      />
      <SlotPicker
        slots={day.slots}
        selected={slot}
        onSelect={setSlot}
        onNextAvailable={nextOpen ? () => setDayKey(nextOpen.key) : undefined}
      />
      <p className="tabular text-sm text-muted-foreground" aria-live="polite">
        Selected: {slot === null ? "nothing yet" : `${formatShortDate(day.date)} · ${formatMinutes(slot)}`}
      </p>
    </div>
  );
}

export function SkeletonsDemo() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <DateStripSkeleton />
      <SlotPickerSkeleton />
    </div>
  );
}

/** Radio cards: native radios inside labels (free keyboard + screen-reader support). */
export function RadioCardsDemo() {
  const [value, setValue] = useState<VisitType>("clinic");
  const options = [
    { value: "clinic" as const, label: "In clinic", icon: Building2, fee: doctor.fee },
    { value: "video" as const, label: "Video visit", icon: Video, fee: doctor.videoFee },
  ];
  return (
    <fieldset>
      <legend className="mb-2 text-base font-semibold">Visit type</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map(({ value: v, label, icon: Icon, fee }) => (
          <label
            key={v}
            className={cn(
              "flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-border-strong bg-card p-3",
              "hover:border-brand hover:bg-accent",
              "has-checked:border-2 has-checked:border-primary has-checked:bg-brand-soft",
              "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
            )}
          >
            <input
              type="radio"
              name="pv-visit"
              value={v}
              checked={value === v}
              onChange={() => setValue(v)}
              className="sr-only"
            />
            <Icon className="size-5 text-brand" aria-hidden />
            <span className="flex-1 font-medium">{label}</span>
            <span className="tabular text-sm text-muted-foreground">{formatMoney(fee)}</span>
            {value === v && <CircleCheck className="size-5 text-primary" aria-hidden />}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function OtpDemo() {
  const [code, setCode] = useState("");
  return (
    <div className="max-w-xs space-y-2">
      <Label htmlFor="pv-otp">6-digit code</Label>
      <Input
        id="pv-otp"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        placeholder="000000"
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        className="tabular text-center text-xl tracking-[0.4em]"
      />
    </div>
  );
}

export function DetailsFormDemo() {
  const [patient, setPatient] = useState<PatientDetails>(EMPTY_PATIENT);
  const [valid, setValid] = useState(false);
  return (
    <div className="space-y-4">
      <StepDetails
        value={patient}
        onChange={(p) => {
          setPatient(p);
          setValid(false);
        }}
        onValid={() => setValid(true)}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" form="patient-details" size="lg">
          Review booking
        </Button>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {valid ? "All fields valid." : "Submit empty to see the inline errors."}
        </p>
      </div>
    </div>
  );
}

export function ReviewDemo() {
  const now = useNow();
  const [edited, setEdited] = useState<string | null>(null);
  if (now === null) return <div className="h-64 animate-pulse rounded-2xl bg-muted" />;
  const date = new Date(now);
  date.setDate(date.getDate() + 2);
  return (
    <div className="space-y-2">
      <StepReview
        doctor={doctor}
        visitType="clinic"
        date={date}
        slot={10 * 60 + 30}
        patient={{ ...EMPTY_PATIENT, name: "Dilani Rajapaksha", phone: "+94 77 123 4567", reason: "Follow-up" }}
        onEdit={(s) => setEdited(`Edit pressed: step ${s}`)}
      />
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {edited}
      </p>
    </div>
  );
}
