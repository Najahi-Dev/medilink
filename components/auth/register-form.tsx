"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CircleCheck, Copy, Info, Send, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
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
import { formatCountdown, useCountdown } from "@/lib/use-countdown";
import { FormMessage } from "./form-message";

// Patient registration (P1) and "Patient ID issued" (P2). No password: the system issues an
// 8-digit Patient ID, shows it here and sends it by email and SMS.

type Gender = "female" | "male" | "other" | "prefer_not_to_say";
type Field = "name" | "email" | "nic" | "mobile" | "dob" | "terms";
type Errors = Partial<Record<Field, string>>;

const GENDERS: { value: Gender; label: string }[] = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
  { value: "other", label: "Other" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
];

const RESEND_COOLDOWN_SEC = 300; // backend PATIENT_ID_RESEND_COOLDOWN_SECONDS default

const ORDER: Field[] = ["name", "email", "nic", "mobile", "dob", "terms"];
const FOCUS_ID: Record<Field, string> = {
  name: "reg-name",
  email: "reg-email",
  nic: "reg-nic",
  mobile: "reg-mobile",
  dob: dateOfBirthFirstId("reg-dob"),
  terms: "reg-terms",
};

export function RegisterForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [nic, setNic] = useState("");
  const [mobile, setMobile] = useState("");
  const [dob, setDob] = useState<DateParts>(EMPTY_DATE);
  const [gender, setGender] = useState<Gender | "">("");
  const [terms, setTerms] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState(false);
  const [pending, setPending] = useState(false);
  const [patientId, setPatientId] = useState<string | null>(null);
  const [cooldownFrom, setCooldownFrom] = useState<number | null>(null);
  const [cooldownSec, setCooldownSec] = useState(RESEND_COOLDOWN_SEC);
  const [resending, setResending] = useState(false);
  const resendIn = useCountdown(cooldownFrom, cooldownSec);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (patientId) heading.current?.focus();
  }, [patientId]);

  const validate = (): Errors => {
    const next: Errors = {};
    if (name.trim().length < 2) next.name = "Enter your full name as it appears on your NIC.";
    if (!isValidEmail(email)) next.email = "Enter your email address, e.g. name@example.com.";
    if (!isValidNic(nic)) next.nic = "Enter your NIC: 9 digits with V or X (e.g. 951234567V), or the new 12-digit number.";
    if (!isValidMobile(mobile)) next.mobile = "Enter your mobile number, e.g. 077 123 4567.";
    if (!toIsoDate(dob)) next.dob = "Enter a real date of birth, e.g. 04 / 09 / 1986.";
    if (!terms) next.terms = "Please accept the terms and privacy policy to register.";
    return next;
  };

  // Errors appear only after the first submit, then follow the user's corrections (UI rules §5).
  const errors: Errors = submitted ? validate() : {};

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitted(true);
    const found = validate();
    const first = ORDER.find((field) => found[field]);
    if (first) {
      document.getElementById(FOCUS_ID[first])?.focus();
      return;
    }
    setPending(true);
    setFormError(null);
    setDuplicate(false);
    try {
      const result = await apiFetch<{ patientId: string }>("/api/auth/patient/register", {
        method: "POST",
        json: { name, email, nic, mobile, dateOfBirth: toIsoDate(dob), gender },
      });
      setPatientId(result.patientId);
      setCooldownFrom(Date.now());
      setCooldownSec(RESEND_COOLDOWN_SEC);
    } catch (err) {
      if (err instanceof ApiError && err.code === "ALREADY_REGISTERED") setDuplicate(true);
      else setFormError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  async function resend() {
    if (!patientId) return;
    setResending(true);
    try {
      const result = await apiFetch<{ retryAfterSec: number }>("/api/auth/patient/resend-id", { method: "POST", json: { patientId } });
      toast.success("Patient ID sent again", { description: "Check your email and text messages." });
      setCooldownSec(result.retryAfterSec);
      setCooldownFrom(Date.now());
    } catch (err) {
      if (err instanceof ApiError && err.code === "RESEND_COOLDOWN") {
        setCooldownSec(Number(err.data?.retryAfterSec) || 60);
        setCooldownFrom(Date.now());
      }
      toast.error(err instanceof ApiError ? err.message : "We couldn't resend your Patient ID. Please try again.");
    } finally {
      setResending(false);
    }
  }

  const copyId = async () => {
    if (!patientId) return;
    try {
      await navigator.clipboard.writeText(patientId);
      toast.success("Patient ID copied");
    } catch {
      toast.error("Couldn't copy. Please write the number down.");
    }
  };

  // ---------- P2: Patient ID issued ----------
  if (patientId) {
    return (
      <div className="mx-auto max-w-md space-y-6 text-center">
        <CircleCheck className="mx-auto size-12 text-status-avail-fg" aria-hidden />
        <div>
          <h1 ref={heading} tabIndex={-1} className="text-2xl leading-tight font-bold tracking-[-0.02em] outline-none">
            Registration complete
          </h1>
          <p className="mt-1 text-muted-foreground">This is your Patient ID. You&apos;ll use it every time you sign in.</p>
        </div>
        <div className="rounded-2xl border-2 border-primary bg-brand-soft px-4 py-5">
          <p className="text-sm font-medium text-muted-foreground">Your Patient ID</p>
          <p className="tabular mt-1 font-mono text-[2rem] leading-none font-semibold tracking-[0.15em] text-foreground sm:text-[2.5rem]">
            {patientId}
          </p>
          <Button type="button" variant="outline" className="mt-4" onClick={copyId}>
            <Copy aria-hidden />
            Copy Patient ID
          </Button>
        </div>
        <Alert variant="info" className="text-left">
          <Info aria-hidden />
          <AlertTitle>We&apos;ve also sent it to you</AlertTitle>
          <AlertDescription>Your Patient ID was sent to your email and mobile number. Save it somewhere safe.</AlertDescription>
        </Alert>
        <div className="grid gap-2">
          <Link href="/patient-login" className={cn(buttonVariants({ size: "lg" }), "w-full")}>
            Continue to sign in
          </Link>
          <Button type="button" variant="ghost" size="lg" disabled={resending || resendIn > 0} onClick={resend}>
            <Send aria-hidden />
            {resendIn > 0 ? (
              <>
                Resend ID in <span className="tabular">{formatCountdown(resendIn)}</span>
              </>
            ) : resending ? (
              "Sending…"
            ) : (
              "Resend ID"
            )}
          </Button>
        </div>
      </div>
    );
  }

  // ---------- P1: Register ----------
  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div>
        <UserPlus className="size-8 text-brand" aria-hidden />
        <h1 className="mt-3 text-2xl leading-tight font-bold tracking-[-0.02em]">Create your patient account</h1>
        <p className="mt-1 text-muted-foreground">No password needed. You&apos;ll get a Patient ID to sign in with.</p>
      </div>

      {/* One column on phones; two columns from tablet width up. */}
      <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">
      <div className="min-w-0 space-y-2">
        <Label htmlFor="reg-name">Full name</Label>
        <Input id="reg-name" autoComplete="name" value={name} onChange={(e) => setName(e.currentTarget.value)} aria-invalid={!!errors.name || undefined} aria-describedby={errors.name ? "reg-name-error" : undefined} />
        <FieldError id="reg-name-error" message={errors.name} />
      </div>

      <div className="min-w-0 space-y-2">
        <Label htmlFor="reg-email">Email</Label>
        <Input id="reg-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => setEmail(e.currentTarget.value)} aria-invalid={!!errors.email || undefined} aria-describedby={errors.email ? "reg-email-error" : undefined} />
        <FieldError id="reg-email-error" message={errors.email} />
      </div>

      <div className="min-w-0 space-y-2">
        <Label htmlFor="reg-nic">NIC number</Label>
        <Input id="reg-nic" autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="951234567V or 199512345678" value={nic} onChange={(e) => setNic(e.currentTarget.value.toUpperCase())} aria-invalid={!!errors.nic || undefined} aria-describedby={errors.nic ? "reg-nic-error" : "reg-nic-hint"} className="tabular" />
        <p id="reg-nic-hint" className="text-sm text-muted-foreground">We use it to make sure you only have one account.</p>
        <FieldError id="reg-nic-error" message={errors.nic} />
      </div>

      <div className="min-w-0 space-y-2">
        <Label htmlFor="reg-mobile">Mobile number</Label>
        <Input id="reg-mobile" type="tel" inputMode="tel" autoComplete="tel" placeholder="077 123 4567" value={mobile} onChange={(e) => setMobile(e.currentTarget.value)} aria-invalid={!!errors.mobile || undefined} aria-describedby={errors.mobile ? "reg-mobile-error" : "reg-mobile-hint"} className="tabular" />
        <p id="reg-mobile-hint" className="text-sm text-muted-foreground">We text your Patient ID, sign-in codes and appointment reminders here.</p>
        <FieldError id="reg-mobile-error" message={errors.mobile} />
      </div>

      <div className="min-w-0">
        <DateOfBirthInput idPrefix="reg-dob" value={dob} onChange={setDob} errorId="reg-dob-error" invalid={!!errors.dob} />
        <FieldError id="reg-dob-error" message={errors.dob} />
      </div>

      <ChoiceCards legend="Gender" name="gender" optional options={GENDERS} value={gender} onChange={setGender} />
      </div>

      <div className="border-t pt-5">
        <label className="flex min-h-12 cursor-pointer items-start gap-3 py-2 text-base">
          <input id="reg-terms" type="checkbox" checked={terms} onChange={(e) => setTerms(e.currentTarget.checked)} aria-invalid={!!errors.terms || undefined} aria-describedby={errors.terms ? "reg-terms-error" : undefined} className="mt-0.5 size-5 shrink-0 accent-primary" />
          <span>I agree to the MediLink terms of use and privacy policy, and to MediLink storing my details to manage my appointments.</span>
        </label>
        <FieldError id="reg-terms-error" message={errors.terms} />
      </div>

      <div aria-live="polite">
        {duplicate && (
          <Alert variant="warning">
            <Info aria-hidden />
            <AlertTitle>You already have an account</AlertTitle>
            <AlertDescription>
              <p>These details match an existing patient. Sign in with your Patient ID, or recover it if you&apos;ve lost it.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href="/patient-login" className={buttonVariants()}>Sign in</Link>
                <Link href="/recover-id" className={buttonVariants({ variant: "outline" })}>Recover my Patient ID</Link>
              </div>
            </AlertDescription>
          </Alert>
        )}
      </div>
      <FormMessage id="register-message" error={formError} />

      <div className="flex justify-end">
        <Button type="submit" size="lg" className="w-full md:w-auto md:min-w-56" disabled={pending}>
          {pending && <Loader size="sm" label="Registering" className="text-current" />}
          {pending ? "Registering…" : "Register"}
        </Button>
      </div>
    </form>
  );
}
