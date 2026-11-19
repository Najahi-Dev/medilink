"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Building2, CircleCheck, Copy, IdCard, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { DateOfBirthInput, EMPTY_DATE, dateOfBirthFirstId, toIsoDate, type DateParts } from "@/components/forms/date-of-birth-input";
import { FieldError } from "@/components/forms/field-error";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { useSmsEnabled } from "@/lib/use-sms-enabled";
import { isValidNic } from "@/lib/identity";
import { useCountdown } from "@/lib/use-countdown";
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
        <CircleCheck className="mx-auto size-12 text-status-avail-fg" aria-hidden />
        <div>
          <h1 ref={heading} tabIndex={-1} className="text-2xl leading-tight font-bold tracking-[-0.02em] outline-none">
            Here&apos;s your Patient ID
          </h1>
          <p className="mt-1 text-muted-foreground">We&apos;ve also sent it to you {channel === "sms" ? "by text message" : "by email"}.</p>
        </div>
        <div className="rounded-2xl border-2 border-primary bg-brand-soft px-4 py-5">
          <p className="tabular font-mono text-[2rem] leading-none font-semibold tracking-[0.15em] sm:text-[2.5rem]">{patientId}</p>
          <Button type="button" variant="outline" className="mt-4" onClick={copyId}>
            <Copy aria-hidden />
            Copy Patient ID
          </Button>
        </div>
        <Link href="/patient-login" className={cn(buttonVariants({ size: "lg" }), "w-full")}>
          Sign in now
        </Link>
      </div>
    );
  }

  if (step === "verify") {
    return (
      <form onSubmit={verify} noValidate className="space-y-5">
        <div>
          <ShieldCheck className="size-8 text-brand" aria-hidden />
          <h1 ref={heading} tabIndex={-1} className="mt-3 text-2xl leading-tight font-bold tracking-[-0.02em] outline-none">
            Enter the code we sent
          </h1>
          <p className="mt-1 text-muted-foreground">
            If your details match our records, we&apos;ve sent a 6-digit code to your registered {channel === "sms" ? "mobile number" : "email address"}.
          </p>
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
        <div className="flex flex-col gap-1">
          <Button type="button" variant="ghost" disabled={pending || resendIn > 0} onClick={sendCode}>
            {resendIn > 0 ? <>Send a new code in <span className="tabular">{resendIn}</span>s</> : "Send a new code"}
          </Button>
          <Button type="button" variant="ghost" onClick={() => { setStep("identify"); setError(null); }}>
            Change my details
          </Button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); void sendCode(); }} noValidate className="space-y-5">
      <div>
        <IdCard className="size-8 text-brand" aria-hidden />
        <h1 className="mt-3 text-2xl leading-tight font-bold tracking-[-0.02em]">Recover your Patient ID</h1>
        <p className="mt-1 text-muted-foreground">Confirm who you are and we&apos;ll send a code to the mobile or email you registered with.</p>
      </div>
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
      </Button>
      <Alert>
        <Building2 aria-hidden />
        <AlertTitle>No longer have that mobile or email?</AlertTitle>
        <AlertDescription>Visit the clinic reception with your NIC. They can check your identity, update your contact details and resend your Patient ID.</AlertDescription>
      </Alert>
    </form>
  );
}
