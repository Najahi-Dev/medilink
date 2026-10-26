"use client";

import { useState } from "react";
import { AlertCircle } from "lucide-react";
import { cn } from "cn";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { REASONS } from "@/lib/clinic-data";
import { DATE_FIELD_ORDER } from "@/lib/format";

export type PatientDetails = {
  forWhom: "self" | "other";
  name: string;
  dob: { day: string; month: string; year: string };
  phone: string;
  reason: string | null;
};

export const EMPTY_PATIENT: PatientDetails = {
  forWhom: "self",
  name: "",
  dob: { day: "", month: "", year: "" },
  phone: "",
  reason: null,
};

type Errors = Partial<Record<"name" | "dob" | "phone", string>>;

export function validatePatient(p: PatientDetails): Errors {
  const errors: Errors = {};
  if (p.name.trim().length < 2) errors.name = "Enter the patient's full name.";

  const [d, m, y] = [Number(p.dob.day), Number(p.dob.month), Number(p.dob.year)];
  const date = new Date(y, m - 1, d);
  const valid =
    p.dob.year.length === 4 &&
    y >= 1900 &&
    date.getFullYear() === y &&
    date.getMonth() === m - 1 &&
    date.getDate() === d &&
    date.getTime() <= Date.now();
  if (!valid) errors.dob = "Enter a real date of birth, e.g. 04 / 09 / 1986.";

  if (p.phone.replace(/\D/g, "").length < 7) errors.phone = "Enter a mobile number so we can text your reminder.";
  return errors;
}

const DOB_FIELDS = {
  day: { label: "Day", placeholder: "DD", maxLength: 2, autoComplete: "bday-day", width: "w-[4.5rem]" },
  month: { label: "Month", placeholder: "MM", maxLength: 2, autoComplete: "bday-month", width: "w-[4.5rem]" },
  year: { label: "Year", placeholder: "YYYY", maxLength: 4, autoComplete: "bday-year", width: "w-24" },
} as const;

export function StepDetails({
  value,
  onChange,
  onValid,
}: {
  value: PatientDetails;
  onChange: (v: PatientDetails) => void;
  onValid: () => void;
}) {
  const [errors, setErrors] = useState<Errors>({});
  const set = <K extends keyof PatientDetails>(key: K, v: PatientDetails[K]) => onChange({ ...value, [key]: v });
  const self = value.forWhom === "self";

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const next = validatePatient(value);
    setErrors(next);
    const first = (["name", "dob", "phone"] as const).find((k) => next[k]);
    if (first) {
      document.getElementById(first === "dob" ? `dob-${DATE_FIELD_ORDER[0]}` : first)?.focus();
      return;
    }
    onValid();
  }

  return (
    <form id="patient-details" noValidate onSubmit={handleSubmit} className="space-y-7">
      <fieldset>
        <legend className="text-base font-semibold">Who is this appointment for?</legend>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {(
            [
              ["self", "Myself"],
              ["other", "Someone else"],
            ] as const
          ).map(([id, label]) => (
            <label
              key={id}
              className={cn(
                "flex h-12 cursor-pointer items-center justify-center rounded-xl border bg-card px-3 text-center text-sm font-medium transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring sm:text-base",
                value.forWhom === id
                  ? "border-2 border-primary bg-accent text-accent-foreground"
                  : "border-border-strong hover:border-brand",
              )}
            >
              <input
                type="radio"
                name="for-whom"
                checked={value.forWhom === id}
                onChange={() => set("forWhom", id)}
                className="sr-only"
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <Label htmlFor="name" className="text-sm font-medium">
          {self ? "Your full name" : "Patient's full name"}
        </Label>
        <Input
          id="name"
          className="mt-2"
          autoComplete={self ? "name" : "off"}
          value={value.name}
          onChange={(e) => set("name", e.target.value)}
          aria-invalid={!!errors.name}
          aria-describedby="name-error"
        />
        <FieldError id="name-error" message={errors.name} />
      </div>

      <fieldset aria-describedby="dob-error">
        <legend className="text-sm font-medium">Date of birth</legend>
        <div className="mt-2 flex flex-wrap items-end gap-2">
          {DATE_FIELD_ORDER.map((part, i) => {
            const f = DOB_FIELDS[part];
            return (
              <div key={part} className="flex items-end gap-2">
                {i > 0 && (
                  <span className="pb-3 text-muted-foreground" aria-hidden>
                    /
                  </span>
                )}
                <div>
                  <Label htmlFor={`dob-${part}`} className="text-xs text-muted-foreground">
                    {f.label}
                  </Label>
                  <Input
                    id={`dob-${part}`}
                    className={cn("tabular mt-1 text-center", f.width)}
                    inputMode="numeric"
                    pattern="[0-9]*"
                    placeholder={f.placeholder}
                    maxLength={f.maxLength}
                    autoComplete={self ? f.autoComplete : "off"}
                    value={value.dob[part]}
                    aria-invalid={!!errors.dob}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "");
                      set("dob", { ...value.dob, [part]: digits });
                      // Move to the next box once this one is full.
                      const nextPart = DATE_FIELD_ORDER[i + 1];
                      if (digits.length === f.maxLength && nextPart) document.getElementById(`dob-${nextPart}`)?.focus();
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <FieldError id="dob-error" message={errors.dob} />
      </fieldset>

      <div>
        <Label htmlFor="phone" className="text-sm font-medium">
          Mobile number
        </Label>
        <p id="phone-hint" className="mt-1 text-sm text-muted-foreground">
          We’ll text your confirmation and a reminder the day before.
        </p>
        <Input
          id="phone"
          type="tel"
          inputMode="tel"
          autoComplete={self ? "tel" : "off"}
          className="tabular mt-2"
          value={value.phone}
          onChange={(e) => set("phone", e.target.value)}
          aria-invalid={!!errors.phone}
          aria-describedby="phone-hint phone-error"
        />
        <FieldError id="phone-error" message={errors.phone} />
      </div>

      <fieldset>
        <legend className="text-sm font-medium">
          Reason for visit <span className="font-normal text-muted-foreground">(optional)</span>
        </legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {REASONS.map((reason) => {
            const active = value.reason === reason;
            return (
              <button
                key={reason}
                type="button"
                aria-pressed={active}
                onClick={() => set("reason", active ? null : reason)}
                className={cn(
                  "h-12 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-fine:h-10",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border-strong bg-card hover:border-brand hover:bg-accent",
                )}
              >
                {reason}
              </button>
            );
          })}
        </div>
      </fieldset>
    </form>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return (
    <p
      id={id}
      aria-live="polite"
      className={cn(
        message
          ? "mt-2 flex items-start gap-1.5 rounded-md bg-status-canc-bg px-2.5 py-1.5 text-sm text-status-canc-fg"
          : "sr-only",
      )}
    >
      {message && <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />}
      {message}
    </p>
  );
}
