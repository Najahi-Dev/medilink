"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { ConfirmPasswordField } from "./confirm-password-field";
import { FormMessage } from "./form-message";
import { PasswordInput } from "./password-input";
import { PasswordRules, passwordMeetsRules } from "./password-rules";

// Change password (screen A3). Forced after signing in with a temporary password; the backend then
// signs out every device, so the user signs in again with the new password.
export function ChangePasswordForm({ forced, embedded = false }: { forced: boolean; embedded?: boolean }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const currentRef = useRef<HTMLInputElement>(null);
  const newRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const currentPassword = String(form.get("current") ?? "");
    const confirm = String(form.get("confirm") ?? "");
    setSubmitted(true);
    if (!currentPassword) {
      setError(forced ? "Enter the temporary password from your email." : "Enter your current password.");
      currentRef.current?.focus();
      return;
    }
    if (!passwordMeetsRules(password)) {
      setError("Your new password doesn't meet all the rules yet.");
      newRef.current?.focus();
      return;
    }
    if (password === currentPassword) {
      setError("Choose a new password that's different from the current one.");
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
      await apiFetch("/api/auth/password/change", { method: "POST", json: { currentPassword, password, confirm } });
      router.replace("/login?notice=changed");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
      setPending(false);
    }
  }

  const errorId = "change-password-message";
  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {embedded ? (
        <p className="text-sm text-muted-foreground">After changing it, you&apos;ll sign in again on every device.</p>
      ) : (
        <div>
          <LockKeyhole className="size-8 text-brand" aria-hidden />
          <h1 className="mt-3 text-2xl leading-tight font-bold tracking-[-0.02em]">
            {forced ? "Create your password" : "Change password"}
          </h1>
          <p className="mt-1 text-muted-foreground">
            {forced
              ? "You signed in with a temporary password. Choose your own before you continue."
              : "After changing it, you'll sign in again on every device."}
          </p>
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="current">{forced ? "Temporary password" : "Current password"}</Label>
        <PasswordInput ref={currentRef} id="current" name="current" autoComplete="current-password" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="new-password">New password</Label>
        <PasswordInput
          ref={newRef}
          id="new-password"
          name="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.currentTarget.value)}
          aria-describedby="password-rules"
        />
        <PasswordRules password={password} id="password-rules" />
      </div>
      <ConfirmPasswordField ref={confirmRef} password={password} submitted={submitted} />
      <FormMessage id={errorId} error={error} />
      <Button
        type="submit"
        size="lg"
        // On the profile page this is a secondary action (one filled button per view).
        variant={embedded ? "outline" : "default"}
        className={embedded ? "w-full sm:w-auto" : "w-full"}
        disabled={pending}
      >
        {pending && <Loader size="sm" label="Saving" className="text-current" />}
        {pending ? "Saving…" : "Save new password"}
      </Button>
    </form>
  );
}
