"use client";

import { useEffect, useRef, useState } from "react";
import { WelcomeScreen } from "@/components/brand/welcome-screen";
import { useRouter, useSearchParams } from "next/navigation";
import { CircleCheck, Mail, MessageSquareText, ShieldCheck, UserRound } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { useCountdown } from "@/lib/use-countdown";
import { FormMessage } from "./form-message";
import { OtpInput, type OtpInputHandle } from "./otp-input";

// Patient sign-in (screens P2a + P2b): 8-digit Patient ID → choose SMS or email → 6-digit code.
// Patients have no password.

type Channel = "sms" | "email";
const RESEND_SECONDS = 60; // matches the backend's OTP_RESEND_COOLDOWN_SECONDS default

const CHANNELS: { value: Channel; label: string; icon: typeof Mail }[] = [
  { value: "sms", label: "Text message (SMS)", icon: MessageSquareText },
  { value: "email", label: "Email", icon: Mail },
];

const message = (err: unknown) =>
  err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.";

export function PatientLoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next") ?? undefined;

  const [step, setStep] = useState<"id" | "code">("id");
  const [patientId, setPatientId] = useState("");
  const [channel, setChannel] = useState<Channel>("sms");
  const [destination, setDestination] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sentAt, setSentAt] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);
  const resendIn = useCountdown(sentAt, RESEND_SECONDS);

  const idRef = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const otpRef = useRef<OtpInputHandle>(null);

  useEffect(() => {
    if (step === "code") heading.current?.focus();
  }, [step]);

  async function sendCode() {
    const id = patientId.replace(/\D/g, "");
    if (id.length !== 8) {
      setError("Enter your 8-digit Patient ID. You'll find it in your registration email or SMS.");
      idRef.current?.focus();
      return;
    }
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<{ maskedDestination: string | null }>("/api/auth/patient/login", {
        method: "POST",
        json: { patientId: id, channel },
      });
      setDestination(result.maskedDestination);
      setSentAt(Date.now());
      setCode("");
      setStep("code");
    } catch (err) {
      setError(message(err));
      if (step === "id") idRef.current?.focus();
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
      const result = await apiFetch<{ redirectTo: string }>("/api/auth/patient/verify", {
        method: "POST",
        json: { patientId: patientId.replace(/\D/g, ""), otp: code, rememberMe: remember, next },
      });
      setLeaving(true);
      router.replace(result.redirectTo);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === "OTP_EXHAUSTED"
          ? "Too many incorrect codes. Send a new code and try again."
          : message(err),
      );
      setCode("");
      otpRef.current?.focus();
      setPending(false);
    }
  }

  const errorId = "patient-login-message";

  if (leaving) return <WelcomeScreen overlay />;

  if (step === "code") {
    return (
      <form onSubmit={verify} noValidate className="space-y-5">
        <div>
          <ShieldCheck className="size-8 text-brand" aria-hidden />
          <h1 ref={heading} tabIndex={-1} className="mt-3 text-2xl leading-tight font-bold tracking-[-0.02em] outline-none">
            Enter the code we sent
          </h1>
          <p className="mt-1 text-muted-foreground">
            We sent a 6-digit code {channel === "sms" ? "by text message" : "by email"}
            {destination ? (
              <>
                {" "}to <span className="font-medium break-all text-foreground">{destination}</span>
              </>
            ) : null}
            . It works once and expires in a few minutes.
          </p>
        </div>
        <div className="space-y-2">
          <p id="otp-label" className="text-sm font-medium">
            6-digit code
          </p>
          <OtpInput ref={otpRef} value={code} onChange={setCode} labelledBy="otp-label" describedBy={error ? errorId : undefined} invalid={!!error} disabled={pending} />
        </div>
        <label className="flex min-h-12 cursor-pointer items-center gap-3 text-base">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.currentTarget.checked)} className="size-5 shrink-0 accent-primary" />
          Keep me signed in on this device
        </label>
        <FormMessage id={errorId} error={error} />
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending && <Loader size="sm" label="Checking" className="text-current" />}
          {pending ? "Checking…" : "Verify and sign in"}
        </Button>
        <div className="flex flex-col gap-1">
          <Button type="button" variant="ghost" disabled={pending || resendIn > 0} onClick={sendCode} aria-live="polite">
            {resendIn > 0 ? (
              <>
                Send a new code in <span className="tabular">{resendIn}</span>s
              </>
            ) : (
              "Send a new code"
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setStep("id");
              setError(null);
              setCode("");
            }}
          >
            Change how I get the code
          </Button>
        </div>
      </form>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void sendCode();
      }}
      noValidate
      className="space-y-5"
    >
      <div>
        <UserRound className="size-8 text-brand" aria-hidden />
        <h1 className="mt-3 text-2xl leading-tight font-bold tracking-[-0.02em]">Patient sign in</h1>
        <p className="mt-1 text-muted-foreground">Use the 8-digit Patient ID we gave you when you registered.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="patient-id">Patient ID</Label>
        <Input
          ref={idRef}
          id="patient-id"
          value={patientId}
          onChange={(e) => setPatientId(e.currentTarget.value.replace(/\D/g, "").slice(0, 8))}
          inputMode="numeric"
          autoComplete="username"
          placeholder="12345678"
          className="tabular tracking-[0.2em]"
          aria-invalid={!!error || undefined}
          aria-describedby={error ? errorId : undefined}
        />
      </div>
      <fieldset>
        <legend className="mb-2 text-base font-semibold">Send my code by</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {CHANNELS.map(({ value, label, icon: Icon }) => (
            <label
              key={value}
              className={cn(
                "flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-border-strong bg-card p-3",
                "hover:border-brand hover:bg-accent",
                "has-checked:border-2 has-checked:border-primary has-checked:bg-brand-soft",
                "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
              )}
            >
              <input type="radio" name="channel" value={value} checked={channel === value} onChange={() => setChannel(value)} className="sr-only" />
              <Icon className="size-5 shrink-0 text-brand" aria-hidden />
              <span className="flex-1 font-medium">{label}</span>
              {channel === value && <CircleCheck className="size-5 shrink-0 text-primary" aria-hidden />}
            </label>
          ))}
        </div>
      </fieldset>
      <FormMessage id={errorId} error={error} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending && <Loader size="sm" label="Sending code" className="text-current" />}
        {pending ? "Sending…" : "Send code"}
      </Button>
    </form>
  );
}
