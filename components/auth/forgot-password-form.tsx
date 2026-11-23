"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { ConfirmPasswordField } from "./confirm-password-field";
import { FormMessage } from "./form-message";
import { OtpInput, type OtpInputHandle } from "./otp-input";
import { PasswordInput } from "./password-input";
import { PasswordRules, passwordMeetsRules } from "./password-rules";

// Staff forgot password (screen A2). The backend emails a 6-digit reset code (not a link), so step 2
// asks for that code plus the new password.

const message = (err: unknown) =>
  err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.";

export function ForgotPasswordForm() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "reset">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const otpRef = useRef<OtpInputHandle>(null);
  const newRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);

  async function requestCode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter the email address you sign in with, e.g. name@clinic.lk.");
      emailRef.current?.focus();
      return;
    }
    setPending(true);
    setError(null);
    try {
      await apiFetch("/api/auth/password/forgot", { method: "POST", json: { email } });
      setStep("reset");
    } catch (err) {
      setError(message(err));
    } finally {
      setPending(false);
    }
  }

  async function reset(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const confirm = String(new FormData(e.currentTarget).get("confirm") ?? "");
    setSubmitted(true);
    if (code.length !== 6) {
      setError("Enter all 6 digits of the code from the email.");
      otpRef.current?.focus();
      return;
    }
    if (!passwordMeetsRules(password)) {
      setError("Your new password doesn't meet all the rules yet.");
      newRef.current?.focus();
      return;
    }
    if (password !== confirm) {
      setError(null); // shown under "Confirm new password"
      confirmRef.current?.focus();
      return;
    }
    setPending(true);
    setError(null);
    try {
      await apiFetch("/api/auth/password/reset", { method: "POST", json: { email, code, password, confirm } });
      router.replace("/login?notice=reset");
    } catch (err) {
      setError(message(err));
      setPending(false);
    }
  }

  const errorId = "forgot-password-message";

  if (step === "reset") {
    return (
      <form onSubmit={reset} noValidate className="space-y-5">
        <div>
          <MailCheck className="size-8 text-brand" aria-hidden />
          <h1 className="mt-3 text-2xl leading-tight font-bold tracking-[-0.02em]">Check your inbox</h1>
          <p className="mt-1 text-muted-foreground">
            If <span className="font-medium break-all text-foreground">{email}</span> has a staff account, we&apos;ve emailed it a 6-digit code.
          </p>
        </div>
        <div className="space-y-2">
          <p id="reset-code-label" className="text-sm font-medium">
            Code from the email
          </p>
          <OtpInput ref={otpRef} value={code} onChange={setCode} labelledBy="reset-code-label" disabled={pending} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="new-password">New password</Label>
          <PasswordInput
            ref={newRef}
            id="new-password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.currentTarget.value)}
            aria-describedby="reset-password-rules"
          />
          <PasswordRules password={password} id="reset-password-rules" />
        </div>
        <ConfirmPasswordField ref={confirmRef} password={password} submitted={submitted} />
        <FormMessage id={errorId} error={error} />
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending && <Loader size="sm" label="Saving" className="text-current" />}
          {pending ? "Saving…" : "Reset password"}
        </Button>
        <Button type="button" variant="ghost" className="w-full" onClick={() => setStep("email")}>
          Use a different email
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={requestCode} noValidate className="space-y-5">
      <div>
        <KeyRound className="size-8 text-brand" aria-hidden />
        <h1 className="mt-3 text-2xl leading-tight font-bold tracking-[-0.02em]">Reset your password</h1>
        <p className="mt-1 text-muted-foreground">For staff accounts. We&apos;ll email you a code to set a new password.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          ref={emailRef}
          id="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          onChange={(e) => setEmail(e.currentTarget.value)}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? errorId : undefined}
        />
      </div>
      <FormMessage id={errorId} error={error} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending && <Loader size="sm" label="Sending" className="text-current" />}
        {pending ? "Sending…" : "Email me a code"}
      </Button>
    </form>
  );
}
