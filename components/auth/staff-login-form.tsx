"use client";

import { useEffect, useRef, useState } from "react";
import { WelcomeScreen } from "@/components/brand/welcome-screen";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Copy, KeyRound, ShieldCheck, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { BackupCodesList } from "./backup-codes";
import { FormMessage } from "./form-message";
import { OtpInput, type OtpInputHandle } from "./otp-input";
import { PasswordInput } from "./password-input";

// Staff sign-in (A1) and the super-admin authenticator steps (S1): first-time setup with QR code
// and backup codes, or the 6-digit / backup code on later sign-ins.

type Step = "password" | "mfa" | "setup" | "backup";
type LoginResult = { step: "done" | "mfa" | "mfa_setup"; redirectTo?: string };
type SignedIn = { redirectTo: string; backupCodes?: string[] };

const NOTICES: Record<string, string> = {
  changed: "Password changed. Sign in with your new password.",
  reset: "Password reset. Sign in with your new password.",
  "signed-out": "You've signed out.",
};

const message = (err: unknown) =>
  err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.";

export function StaffLoginForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? undefined;
  const notice = NOTICES[params.get("notice") ?? ""] ?? null;

  const [step, setStep] = useState<Step>("password");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [code, setCode] = useState("");
  const [useBackup, setUseBackup] = useState(false);
  const [backupCode, setBackupCode] = useState("");
  const [setup, setSetup] = useState<{ qrCode: string; manualEntryKey: string } | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [savedCodes, setSavedCodes] = useState(false);
  const [redirectTo, setRedirectTo] = useState("/");

  const heading = useRef<HTMLHeadingElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const otpRef = useRef<OtpInputHandle>(null);
  const changed = useRef(false);

  useEffect(() => {
    // Move focus to the new step's heading (but not on first load).
    if (changed.current) heading.current?.focus();
    changed.current = true;
  }, [step]);

  const [leaving, setLeaving] = useState(false);
  const go = (path: string) => {
    setLeaving(true);
    // A full page load, not a client-side route change: the new session cookies are always sent,
    // and if the dashboard fails or redirects, the browser shows that instead of this overlay
    // spinning forever.
    window.location.replace(path);
  };

  const restart = (text: string) => {
    setStep("password");
    setCode("");
    setBackupCode("");
    setSetup(null);
    setError(text);
  };

  const handleError = (err: unknown) => {
    if (err instanceof ApiError && err.code === "MFA_RESTART") return restart(err.message);
    setError(message(err));
  };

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
      const result = await apiFetch<LoginResult>("/api/auth/staff/login", {
        method: "POST",
        json: { email, password, rememberMe: form.get("remember") === "on", next },
      });
      if (result.step === "done" && result.redirectTo) return go(result.redirectTo);
      if (result.step === "mfa") {
        setStep("mfa");
        return;
      }
      const qr = await apiFetch<{ qrCode: string; manualEntryKey: string }>("/api/auth/mfa/setup", { method: "POST" });
      setSetup(qr);
      setStep("setup");
    } catch (err) {
      handleError(err);
      emailRef.current?.focus();
    } finally {
      setPending(false);
    }
  }

  async function submitCode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = useBackup ? backupCode.trim() : code;
    if (useBackup ? !/^[a-f0-9]{10}$/i.test(value) : value.length !== 6) {
      setError(useBackup ? "Enter one of your 10-character backup codes." : "Enter all 6 digits of the code.");
      if (!useBackup) otpRef.current?.focus();
      return;
    }
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<SignedIn>("/api/auth/mfa", { method: "POST", json: { code: value, next } });
      go(result.redirectTo);
    } catch (err) {
      handleError(err);
      setCode("");
      otpRef.current?.focus();
      setPending(false);
    }
  }

  async function submitSetup(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (code.length !== 6) {
      setError("Enter all 6 digits shown in your authenticator app.");
      otpRef.current?.focus();
      return;
    }
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<SignedIn>("/api/auth/mfa/verify-setup", { method: "POST", json: { code, next } });
      setBackupCodes(result.backupCodes ?? []);
      setRedirectTo(result.redirectTo);
      setStep("backup");
    } catch (err) {
      handleError(err);
      setCode("");
      otpRef.current?.focus();
    } finally {
      setPending(false);
    }
  }

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${what} copied`);
    } catch {
      toast.error(`Couldn't copy. Select the ${what.toLowerCase()} and copy it manually.`);
    }
  };

  const errorId = "staff-login-message";
  const busy = pending ? <Loader size="sm" label="Working" className="text-current" /> : null;

  // ---------- Step: backup codes (shown once after MFA setup) ----------
  if (leaving) return <WelcomeScreen overlay title="Opening your dashboard…" />;

  if (step === "backup") {
    return (
      <div className="space-y-5">
        <div>
          <ShieldCheck className="size-8 text-brand" aria-hidden />
          <h1 ref={heading} tabIndex={-1} className="mt-3 text-2xl leading-tight font-bold tracking-[-0.02em] outline-none">
            Save your backup codes
          </h1>
          <p className="mt-1 text-muted-foreground">
            Two-step sign-in is on. If you lose your phone, each of these codes lets you sign in once. They won&apos;t be shown again.
          </p>
        </div>
        <BackupCodesList codes={backupCodes} />
        <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg text-base">
          <input
            type="checkbox"
            checked={savedCodes}
            onChange={(e) => setSavedCodes(e.currentTarget.checked)}
            className="size-5 shrink-0 accent-primary"
          />
          I&apos;ve saved my backup codes somewhere safe
        </label>
        <Button size="lg" className="w-full" disabled={!savedCodes} onClick={() => go(redirectTo)}>
          Continue to MediLink
        </Button>
      </div>
    );
  }

  // ---------- Step: first-time authenticator setup ----------
  if (step === "setup") {
    return (
      <form onSubmit={submitSetup} noValidate className="space-y-5">
        <div>
          <Smartphone className="size-8 text-brand" aria-hidden />
          <h1 ref={heading} tabIndex={-1} className="mt-3 text-2xl leading-tight font-bold tracking-[-0.02em] outline-none">
            Set up two-step sign-in
          </h1>
          <p className="mt-1 text-muted-foreground">
            Super admin accounts need an authenticator app (for example Google or Microsoft Authenticator).
          </p>
        </div>
        <ol className="list-decimal space-y-4 pl-5 text-base marker:font-semibold">
          <li>
            Scan this code with your app.
            {setup ? (
              <Image
                src={setup.qrCode}
                alt="QR code to add MediLink to your authenticator app"
                width={192}
                height={192}
                unoptimized
                className="mt-3 rounded-xl border bg-card p-2"
              />
            ) : (
              <div className="mt-3 size-48 animate-pulse rounded-xl bg-muted" />
            )}
          </li>
          <li>
            Or choose &ldquo;Enter a setup key&rdquo; and type this key:
            {setup && (
              <div className="mt-2 flex items-center gap-2">
                <code className="min-w-0 flex-1 rounded-lg bg-surface-subtle px-3 py-2 font-mono text-sm break-all">
                  {setup.manualEntryKey}
                </code>
                <Button type="button" variant="outline" size="icon" aria-label="Copy setup key" onClick={() => copy(setup.manualEntryKey, "Setup key")}>
                  <Copy aria-hidden />
                </Button>
              </div>
            )}
          </li>
          <li>
            <span id="setup-code-label">Enter the 6-digit code the app shows.</span>
            <div className="mt-3">
              <OtpInput ref={otpRef} value={code} onChange={setCode} labelledBy="setup-code-label" describedBy={error ? errorId : undefined} invalid={!!error} disabled={pending} />
            </div>
          </li>
        </ol>
        <FormMessage id={errorId} error={error} />
        <Button type="submit" size="lg" className="w-full" disabled={pending || !setup}>
          {busy}
          {pending ? "Checking…" : "Turn on and sign in"}
        </Button>
        <Button type="button" variant="ghost" className="w-full" onClick={() => restart("")}>
          Use a different account
        </Button>
      </form>
    );
  }

  // ---------- Step: authenticator / backup code ----------
  if (step === "mfa") {
    return (
      <form onSubmit={submitCode} noValidate className="space-y-5">
        <div>
          <ShieldCheck className="size-8 text-brand" aria-hidden />
          <h1 ref={heading} tabIndex={-1} className="mt-3 text-2xl leading-tight font-bold tracking-[-0.02em] outline-none">
            Check it&apos;s you
          </h1>
          <p className="mt-1 text-muted-foreground">
            {useBackup ? "Enter one of your saved backup codes." : "Enter the 6-digit code from your authenticator app."}
          </p>
        </div>
        {useBackup ? (
          <div className="space-y-2">
            <Label htmlFor="backup-code">Backup code</Label>
            <Input
              id="backup-code"
              value={backupCode}
              onChange={(e) => setBackupCode(e.currentTarget.value)}
              autoComplete="one-time-code"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={10}
              className="font-mono tracking-widest"
              aria-invalid={!!error || undefined}
              aria-describedby={error ? errorId : undefined}
            />
          </div>
        ) : (
          <div className="space-y-2">
            <p id="mfa-code-label" className="text-sm font-medium">
              6-digit code
            </p>
            <OtpInput ref={otpRef} value={code} onChange={setCode} labelledBy="mfa-code-label" describedBy={error ? errorId : undefined} invalid={!!error} disabled={pending} />
          </div>
        )}
        <FormMessage id={errorId} error={error} />
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {busy}
          {pending ? "Checking…" : "Verify and sign in"}
        </Button>
        <div className="flex flex-col gap-1">
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setUseBackup((v) => !v);
              setError(null);
            }}
          >
            {useBackup ? "Use my authenticator app instead" : "Use a backup code"}
          </Button>
          <Button type="button" variant="ghost" onClick={() => restart("")}>
            Use a different account
          </Button>
        </div>
      </form>
    );
  }

  // ---------- Step: email + password ----------
  return (
    <form onSubmit={submitPassword} noValidate className="space-y-5">
      <div>
        <KeyRound className="size-8 text-brand" aria-hidden />
        <h1 ref={heading} tabIndex={-1} className="mt-3 text-2xl leading-tight font-bold tracking-[-0.02em] outline-none">
          Staff sign in
        </h1>
        <p className="mt-1 text-muted-foreground">For doctors, reception and clinic administrators.</p>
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
        <div className="flex items-baseline justify-between gap-3">
          <Label htmlFor="password">Password</Label>
          <Link href="/forgot-password" className="rounded text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            Forgot password?
          </Link>
        </div>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="current-password"
          aria-invalid={!!error || undefined}
          aria-describedby={error ? errorId : undefined}
        />
      </div>
      <label className="flex min-h-12 cursor-pointer items-center gap-3 text-base">
        <input type="checkbox" name="remember" className="size-5 shrink-0 accent-primary" />
        Keep me signed in for 30 days
      </label>
      <FormMessage id={errorId} error={error} success={!error ? notice : null} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {busy}
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
