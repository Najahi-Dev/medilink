"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CircleAlert, KeyRound, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, apiFetch } from "@/lib/api/client";

type LoginResponse = { mfa: { method: string; destination: string }; devCode?: string };
type MfaResponse = { redirectTo: string };

const METHOD_TEXT: Record<string, string> = {
  email: "We emailed a 6-digit code to",
  sms: "We texted a 6-digit code to",
  authenticator: "Enter the 6-digit code from your authenticator app for",
};

export function LoginForm() {
  const next = useSearchParams().get("next") ?? undefined;
  const [step, setStep] = useState<"password" | "code">("password");
  const [challenge, setChallenge] = useState<LoginResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (step === "code") codeRef.current?.focus();
  }, [step]);

  async function submitPassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    if (!email || !password) {
      setError("Enter your email and password.");
      emailRef.current?.focus();
      return;
    }
    setPending(true);
    setError(null);
    try {
      setChallenge(await apiFetch<LoginResponse>("/api/auth/login", { method: "POST", json: { email, password } }));
      setStep("code");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection.");
      emailRef.current?.focus();
    } finally {
      setPending(false);
    }
  }

  async function submitCode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("code") ?? "").replace(/\D/g, "");
    if (code.length !== 6) {
      setError("Enter all 6 digits of the code.");
      codeRef.current?.focus();
      return;
    }
    setPending(true);
    setError(null);
    try {
      const { redirectTo } = await apiFetch<MfaResponse>("/api/auth/mfa", { method: "POST", json: { code, next } });
      // Full navigation so every server component re-renders with the new session.
      window.location.assign(redirectTo);
    } catch (err) {
      if (err instanceof ApiError && err.code === "mfa_restart") {
        startOver(err.message);
        return;
      }
      setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection.");
      codeRef.current?.select();
      setPending(false);
    }
  }

  function startOver(message: string | null = null) {
    setStep("password");
    setChallenge(null);
    setError(message);
    setPending(false);
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  const errorId = "login-error";
  const errorBox = (
    <div aria-live="polite">
      {error && (
        <p
          id={errorId}
          className="flex items-start gap-2 rounded-lg border border-status-canc-border bg-status-canc-bg p-3 text-sm text-status-canc-fg"
        >
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </div>
  );

  if (step === "code" && challenge) {
    return (
      <form onSubmit={submitCode} noValidate className="space-y-5">
        <div>
          <ShieldCheck className="size-8 text-brand" aria-hidden />
          <h1 className="mt-3 text-2xl leading-tight font-bold tracking-[-0.02em]">Check it&apos;s you</h1>
          <p className="mt-1 text-muted-foreground">
            {METHOD_TEXT[challenge.mfa.method] ?? METHOD_TEXT.email}{" "}
            <span className="font-medium break-all text-foreground">{challenge.mfa.destination}</span>.
          </p>
        </div>

        {challenge.devCode && (
          <p className="rounded-lg border border-dashed border-status-pend-border bg-status-pend-bg p-3 text-sm text-status-pend-fg">
            Mock mode — your code is <span className="tabular font-mono font-semibold">{challenge.devCode}</span>
          </p>
        )}

        <div className="space-y-2">
          <Label htmlFor="code">6-digit code</Label>
          <Input
            ref={codeRef}
            id="code"
            name="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            placeholder="000000"
            aria-invalid={!!error || undefined}
            aria-describedby={error ? errorId : undefined}
            className="tabular text-center text-xl tracking-[0.4em]"
          />
        </div>
        {errorBox}
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? "Checking…" : "Verify and sign in"}
        </Button>
        <Button type="button" variant="ghost" className="w-full" onClick={() => startOver()}>
          Use a different account
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={submitPassword} noValidate className="space-y-5">
      <div>
        <KeyRound className="size-8 text-brand" aria-hidden />
        <h1 ref={headingRef} tabIndex={-1} className="mt-3 text-2xl leading-tight font-bold tracking-[-0.02em] outline-none">
          Sign in to MediLink
        </h1>
        <p className="mt-1 text-muted-foreground">For patients, doctors and clinic staff.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          ref={emailRef}
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? errorId : undefined}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          aria-invalid={!!error || undefined}
          aria-describedby={error ? errorId : undefined}
        />
      </div>
      {errorBox}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Signing in…" : "Continue"}
      </Button>
    </form>
  );
}
