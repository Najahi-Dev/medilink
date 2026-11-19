"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CalendarPlus, CircleCheck, Copy, Info, UserRound } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { FormMessage } from "@/components/auth/form-message";
import { ChoiceCards } from "@/components/forms/choice-cards";
import { DateOfBirthInput, EMPTY_DATE, dateOfBirthFirstId, toIsoDate, type DateParts } from "@/components/forms/date-of-birth-input";
import { FieldError } from "@/components/forms/field-error";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { isValidEmail, isValidMobile, isValidNic } from "@/lib/identity";

// Register a patient at the front desk (RC-2). The search that found nobody pre-fills the matching
// field. A duplicate (same email, NIC or mobile) shows the existing patient so the desk books for
// them instead. On success the issued Patient ID is shown large, and it's also sent by email and
// SMS. POST /patients/register (clinic-scoped). Someone else's details: no autofill.

type Gender = "female" | "male" | "other" | "prefer_not_to_say";
type Field = "name" | "email" | "nic" | "mobile" | "dob";
type Errors = Partial<Record<Field, string>>;
type Existing = { id: string; name: string; patientId: string | null; email: string | null; mobile: string | null };

const GENDERS: { value: Gender; label: string }[] = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
  { value: "other", label: "Other" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
];
const ORDER: Field[] = ["name", "email", "nic", "mobile", "dob"];
const FOCUS_ID: Record<Field, string> = { name: "rp-name", email: "rp-email", nic: "rp-nic", mobile: "rp-mobile", dob: dateOfBirthFirstId("rp-dob") };
const MATCHED: Record<string, string> = { email: "email", nic: "NIC", mobile: "mobile number" };

/** Puts what the desk searched for into the field it looks like. */
function prefill(search: string) {
  const s = search.trim();
  if (isValidEmail(s)) return { email: s };
  if (isValidNic(s)) return { nic: s.toUpperCase() };
  if (isValidMobile(s)) return { mobile: s };
  if (/^\d+$/.test(s)) return {};
  return s.length >= 2 ? { name: s } : {};
}

export function RegisterPatientForm({ search = "", base = "/reception" }: { search?: string; base?: string }) {
  const initial = prefill(search);
  const [name, setName] = useState(initial.name ?? "");
  const [email, setEmail] = useState(initial.email ?? "");
  const [nic, setNic] = useState(initial.nic ?? "");
  const [mobile, setMobile] = useState(initial.mobile ?? "");
  const [dob, setDob] = useState<DateParts>(EMPTY_DATE);
  const [gender, setGender] = useState<Gender | "">("");
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [existing, setExisting] = useState<{ patient: Existing | null; fields: string[] } | null>(null);
  const [pending, setPending] = useState(false);
  const [created, setCreated] = useState<{ id: string; patientId: string; name: string } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const duplicateRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (created) heading.current?.focus();
  }, [created]);
  useEffect(() => {
    if (existing) duplicateRef.current?.focus();
  }, [existing]);

  const validate = (): Errors => {
    const next: Errors = {};
    if (name.trim().length < 2) next.name = "Enter the patient's full name as it appears on their NIC.";
    if (!isValidEmail(email)) next.email = "Enter the patient's email address, e.g. name@example.com.";
    if (!isValidNic(nic)) next.nic = "Enter the NIC: 9 digits with V or X (e.g. 951234567V), or the new 12-digit number.";
    if (!isValidMobile(mobile)) next.mobile = "Enter the mobile number, e.g. 077 123 4567.";
    if (!toIsoDate(dob)) next.dob = "Enter a real date of birth, e.g. 04 / 09 / 1986.";
    return next;
  };
  const errors: Errors = submitted ? validate() : {};

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitted(true);
    const first = ORDER.find((f) => validate()[f]);
    if (first) return document.getElementById(FOCUS_ID[first])?.focus();
    setPending(true);
    setFormError(null);
    setExisting(null);
    try {
      const result = await apiFetch<{ data: { id: string; patientId: string; name: string } }>("/api/v1/patients/register", {
        method: "POST",
        json: { name: name.trim(), email: email.trim(), nic: nic.trim(), mobile: mobile.trim(), dateOfBirth: toIsoDate(dob), ...(gender && { gender }) },
      });
      setCreated(result.data);
    } catch (err) {
      const body = err instanceof ApiError ? (err.data?.data as { duplicateWarning?: boolean; matchedFields?: string[]; existingPatient?: Existing } | undefined) : undefined;
      if (err instanceof ApiError && err.status === 409 && body?.duplicateWarning) setExisting({ patient: body.existingPatient ?? null, fields: body.matchedFields ?? [] });
      else setFormError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  if (created) {
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(created.patientId);
        toast.success("Patient ID copied");
      } catch {
        toast.error("Couldn't copy. Please write the number down.");
      }
    };
    return (
      <div className="mx-auto max-w-xl space-y-6 text-center">
        <CircleCheck className="mx-auto size-12 text-status-avail-fg" aria-hidden />
        <div>
          <h2 ref={heading} tabIndex={-1} className="text-2xl leading-tight font-bold tracking-[-0.02em] outline-none sm:text-[1.75rem]">
            {created.name} is registered
          </h2>
          <p className="mt-1 text-muted-foreground">Give the patient this Patient ID. It was also sent to their email and mobile number.</p>
        </div>
        <div className="rounded-2xl border-2 border-primary bg-brand-soft px-4 py-5">
          <p className="text-sm font-medium text-muted-foreground">Patient ID</p>
          <p className="mt-1 font-mono text-[2rem] leading-none font-semibold tracking-[0.15em] text-foreground tabular sm:text-[2.5rem]">{created.patientId}</p>
          <Button type="button" variant="outline" className="mt-4" onClick={copy}>
            <Copy aria-hidden />
            Copy Patient ID
          </Button>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <Link href={`${base}/book?patient=${created.id}`} className={cn(buttonVariants({ size: "lg" }), "w-full")}>
            <CalendarPlus aria-hidden />
            Book appointment
          </Link>
          <Link href={`${base}/patients/${created.id}`} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-full")}>
            <UserRound aria-hidden />
            Open patient
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5 rounded-2xl border bg-card p-4 sm:p-6">
      <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">
        <div className="min-w-0 space-y-2">
          <Label htmlFor="rp-name">Full name</Label>
          <Input id="rp-name" autoComplete="off" value={name} onChange={(e) => setName(e.currentTarget.value)} aria-invalid={!!errors.name || undefined} aria-describedby={errors.name ? "rp-name-error" : undefined} />
          <FieldError id="rp-name-error" message={errors.name} />
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="rp-nic">NIC number</Label>
          <Input id="rp-nic" autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="951234567V or 199512345678" value={nic} onChange={(e) => setNic(e.currentTarget.value.toUpperCase())} aria-invalid={!!errors.nic || undefined} aria-describedby={errors.nic ? "rp-nic-error" : undefined} className="tabular" />
          <FieldError id="rp-nic-error" message={errors.nic} />
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="rp-mobile">Mobile number</Label>
          <Input id="rp-mobile" type="tel" inputMode="tel" autoComplete="off" placeholder="077 123 4567" value={mobile} onChange={(e) => setMobile(e.currentTarget.value)} aria-invalid={!!errors.mobile || undefined} aria-describedby={errors.mobile ? "rp-mobile-error" : "rp-mobile-hint"} className="tabular" />
          <p id="rp-mobile-hint" className="text-sm text-muted-foreground">The Patient ID, sign-in codes and reminders are texted here.</p>
          <FieldError id="rp-mobile-error" message={errors.mobile} />
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="rp-email">Email</Label>
          <Input id="rp-email" type="email" inputMode="email" autoComplete="off" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => setEmail(e.currentTarget.value)} aria-invalid={!!errors.email || undefined} aria-describedby={errors.email ? "rp-email-error" : undefined} />
          <FieldError id="rp-email-error" message={errors.email} />
        </div>
        <div className="min-w-0">
          <DateOfBirthInput idPrefix="rp-dob" value={dob} onChange={setDob} errorId="rp-dob-error" invalid={!!errors.dob} autoCompleteOff />
          <FieldError id="rp-dob-error" message={errors.dob} />
        </div>
        <ChoiceCards legend="Gender" name="rp-gender" optional options={GENDERS} value={gender} onChange={setGender} />
      </div>

      <div aria-live="polite">
        {existing && (
          <div ref={duplicateRef} tabIndex={-1} className="outline-none">
            <Alert variant="warning">
              <Info aria-hidden />
              <AlertTitle>This patient may already be registered</AlertTitle>
              <AlertDescription>
                <p>
                  The {existing.fields.map((f) => MATCHED[f] ?? f).join(" and ") || "details"} {existing.fields.length > 1 ? "match" : "matches"} an existing account. Book for them instead of
                  registering again.
                </p>
                {existing.patient ? (
                  <div className="mt-3 rounded-xl border bg-card p-3 text-foreground">
                    <p className="font-semibold">{existing.patient.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {existing.patient.patientId && <span className="font-mono">{existing.patient.patientId}</span>}
                      {existing.patient.mobile && <span className="tabular"> · {existing.patient.mobile}</span>}
                      {existing.patient.email && <span> · {existing.patient.email}</span>}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link href={`${base}/book?patient=${existing.patient.id}`} className={buttonVariants()}>
                        <CalendarPlus aria-hidden />
                        Book for this patient
                      </Link>
                      <Link href={`${base}/patients/${existing.patient.id}/recovery`} className={buttonVariants({ variant: "outline" })}>
                        Confirm identity
                      </Link>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2">It belongs to a staff account. Use different contact details for the patient.</p>
                )}
              </AlertDescription>
            </Alert>
          </div>
        )}
      </div>
      <FormMessage id="rp-message" error={formError} />

      <div className="flex justify-end border-t pt-5">
        <Button type="submit" size="lg" className="w-full md:w-auto md:min-w-56" disabled={pending}>
          {pending && <Loader size="sm" label="Registering" className="text-current" />}
          Register patient
        </Button>
      </div>
    </form>
  );
}
