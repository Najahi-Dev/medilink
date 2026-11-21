"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, CircleCheck, Copy, IdCard, Mail, MessageSquareText, PencilLine, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { DateOfBirthInput, EMPTY_DATE, dateOfBirthFirstId, toIsoDate, type DateParts } from "@/components/forms/date-of-birth-input";
import { FieldError } from "@/components/forms/field-error";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { useSmsEnabled } from "@/lib/use-sms-enabled";
import { isValidNic } from "@/lib/identity";
import { useCountdown } from "@/lib/use-countdown";
import { SecureNote, StepHeader, StepLabel } from "./auth-steps";
import { ChannelPicker } from "./channel-picker";
import { FormMessage } from "./form-message";
import { OtpInput, type OtpInputHandle } from "./otp-input";

// Recover Patient ID (P2c): identify with NIC + date of birth → code to the registered mobile or
// email → the ID is shown. The ID is never shown before the code is verified.

type Channel = "sms" | "email";
const RESEND_SECONDS = 60;

const message = (err: unknown) =>
  err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.";

export function RecoverIdForm() {
  const [step, setStep] = useState<"identify" | "verify" | "done">("identify");
  const [nic, setNic] = useState("");
  const [dob, setDob] = useState<DateParts>(EMPTY_DATE);
  const [chosen, setChosen] = useState<Channel>("sms");
  // While SMS is switched off, codes go by email and the SMS choice is hidden.
  const smsOn = useSmsEnabled();
  const channel: Channel = smsOn === false ? "email" : chosen;
  const [submitted, setSubmitted] = useState(false);
  const [code, setCode] = useState("");
  const [patientId, setPatientId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sentAt, setSentAt] = useState<number | null>(null);
  const resendIn = useCountdown(sentAt, RESEND_SECONDS);
  const heading = useRef<HTMLHeadingElement>(null);
  const otpRef = useRef<OtpInputHandle>(null);

  useEffect(() => {
    if (step !== "identify") heading.current?.focus();
  }, [step]);

  const fieldErrors = submitted
    ? {
        nic: isValidNic(nic) ? null : "Enter your NIC: 9 digits with V or X, or the new 12-digit number.",
        dob: toIsoDate(dob) ? null : "Enter your date of birth as on your NIC, e.g. 04 / 09 / 1986.",
      }
    : { nic: null, dob: null };

  async function sendCode() {
    setSubmitted(true);
    if (!isValidNic(nic)) return document.getElementById("rec-nic")?.focus();
    if (!toIsoDate(dob)) return document.getElementById(dateOfBirthFirstId("rec-dob"))?.focus();
    setPending(true);
    setError(null);
    try {
      await apiFetch("/api/auth/patient/recover", { method: "POST", json: { nic, dateOfBirth: toIsoDate(dob), channel } });
      setSentAt(Date.now());
      setCode("");
      setStep("verify");
    } catch (err) {
      setError(message(err));
    } finally {
      setPending(false);
    }
  }

  async function verify(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (code.length !== 6) {
      setError("Enter all 6 digits of the code.");
      otpRef.current?.focus();
      return;
    }
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<{ patientId: string }>("/api/auth/patient/recover/verify", {
        method: "POST",
        json: { nic, dateOfBirth: toIsoDate(dob), channel, otp: code },
      });
      setPatientId(result.patientId);
      setStep("done");
    } catch (err) {
      setError(message(err));
      setCode("");
      otpRef.current?.focus();
    } finally {
      setPending(false);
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

  const errorId = "recover-message";

  if (step === "done" && patientId) {
    return (
      <div className="space-y-6 text-center">
        <div className="flex justify-center">
          <StepLabel n={3} total={3} />
        </div>
        <span className="mx-auto flex size-16 items-center justify-center rounded-full border-2 border-status-conf-border bg-status-conf-bg text-status-conf-fg" aria-hidden>
          <CircleCheck className="size-8" />
        </span>
        <div>
          <h1 ref={heading} tabIndex={-1} className="text-2xl leading-tight font-bold tracking-[-0.02em] outline-none sm:text-[1.75rem]">
            Here&apos;s your Patient ID
          </h1>
          <p className="mt-1.5 text-muted-foreground">We&apos;ve also sent it to you {channel === "sms" ? "by text message" : "by email"}, so you have a copy.</p>
        </div>
        <div className="rounded-2xl border-2 border-primary bg-brand-soft px-4 py-6">
          <p className="text-xs font-semibold tracking-[0.02em] text-muted-foreground uppercase">Patient ID</p>
          <p className="tabular mt-2 font-mono text-[2rem] leading-none font-semibold tracking-[0.15em] break-all sm:text-[2.5rem]">{patientId}</p>
          <Button type="button" variant="outline" className="mt-5 bg-card" onClick={copyId}>
            <Copy aria-hidden />
            Copy Patient ID
          </Button>
        </div>
        <Link href="/patient-login" className={cn(buttonVariants({ size: "lg" }), "w-full")}>
          Sign in now
          <ArrowRight aria-hidden />
        </Link>
        <div className="text-left">
          <SecureNote>Keep your Patient ID private. You&apos;ll use it with a one-time code every time you sign in.</SecureNote>
        </div>
      </div>
    );
  }

  if (step === "verify") {
    return (
      <form onSubmit={verify} noValidate className="space-y-5">
        <StepHeader icon={ShieldCheck} step={2} total={3} title="Enter the code we sent" headingRef={heading}>
          If your details match our records, we&apos;ve sent a 6-digit code to your registered {channel === "sms" ? "mobile number" : "email address"}.
        </StepHeader>
        <div className="flex items-center gap-3 rounded-xl border bg-surface-subtle p-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-card text-primary-strong" aria-hidden>
            {channel === "sms" ? <MessageSquareText className="size-5" /> : <Mail className="size-5" />}
          </span>
          <span className="min-w-0 flex-1 text-sm">
            <span className="block font-medium">Code sent {channel === "sms" ? "by SMS" : "by email"}</span>
            <span className="block text-muted-foreground">
              NIC <span className="tabular font-mono">{nic}</span>
            </span>
          </span>
          <Button type="button" variant="ghost" className="shrink-0 px-3 text-primary" onClick={() => { setStep("identify"); setError(null); }}>
            <PencilLine aria-hidden />
            Change
          </Button>
        </div>
        <div className="space-y-2">
          <p id="rec-code-label" className="text-sm font-medium">6-digit code</p>
          <OtpInput ref={otpRef} value={code} onChange={setCode} labelledBy="rec-code-label" describedBy={error ? errorId : undefined} invalid={!!error} disabled={pending} />
        </div>
        <FormMessage id={errorId} error={error} />
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending && <Loader size="sm" label="Checking" className="text-current" />}
          {pending ? "Checking…" : "Show my Patient ID"}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          Didn&apos;t get it?{" "}
          <Button type="button" variant="link" className="tabular h-auto p-0 align-baseline text-sm" disabled={pending || resendIn > 0} onClick={sendCode}>
            {resendIn > 0 ? `Send a new code in ${resendIn}s` : "Send a new code"}
          </Button>
        </p>
        <SecureNote>The code works once and expires in a few minutes. MediLink never asks for your code by phone.</SecureNote>
      </form>
    );
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); void sendCode(); }} noValidate className="space-y-5">
      <StepHeader icon={IdCard} step={1} total={3} title="Recover your Patient ID" headingRef={heading}>
        Confirm who you are and we&apos;ll send a code to the mobile or email you registered with.
      </StepHeader>
      <div className="space-y-2">
        <Label htmlFor="rec-nic">NIC number</Label>
        <Input id="rec-nic" autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="951234567V or 199512345678" value={nic} onChange={(e) => setNic(e.currentTarget.value.toUpperCase())} aria-invalid={!!fieldErrors.nic || undefined} aria-describedby={fieldErrors.nic ? "rec-nic-error" : undefined} className="tabular" />
        <FieldError id="rec-nic-error" message={fieldErrors.nic} />
      </div>
      <div>
        <DateOfBirthInput idPrefix="rec-dob" value={dob} onChange={setDob} errorId="rec-dob-error" invalid={!!fieldErrors.dob} />
        <FieldError id="rec-dob-error" message={fieldErrors.dob} />
      </div>
      <ChannelPicker legend="Send the code by" name="channel" value={channel} onChange={setChosen} smsAvailable={smsOn !== false} />
      <FormMessage id={errorId} error={error} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending && <Loader size="sm" label="Sending" className="text-current" />}
        {pending ? "Sending…" : "Send code"}
        {!pending && <ArrowRight aria-hidden />}
      </Button>
      <SecureNote>We only use your NIC and date of birth to find your record. Nothing is shown until you enter the code.</SecureNote>
    </form>
  );
}
