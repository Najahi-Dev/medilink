"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FormMessage } from "@/components/auth/form-message";
import { FieldError } from "@/components/forms/field-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { isValidMobile, normaliseMobile } from "@/lib/identity";

const normPhone = (value?: string) => (value?.trim() ? normaliseMobile(value) : "");

// Personal details (A5 / S9): name and phone are editable; email and role are shown read-only.
export function PersonalDetailsForm({ name: initialName, email, mobile: initialMobile }: { name: string; email: string; mobile?: string }) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [mobile, setMobile] = useState(initialMobile ?? "");
  const propSaved = { name: initialName.trim(), mobile: normPhone(initialMobile) };
  const propKey = `${propSaved.name}\0${propSaved.mobile}`;
  const [savedOverride, setSavedOverride] = useState<{ key: string; name: string; mobile: string } | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const saved = savedOverride?.key === propKey ? savedOverride : propSaved;

  const errors = submitted
    ? {
        name: name.trim().length >= 2 ? null : "Enter your full name.",
        mobile: !mobile.trim() || isValidMobile(mobile) ? null : "Enter a valid phone number, e.g. 077 123 4567, or leave it empty.",
      }
    : { name: null, mobile: null };
  const changed = name.trim() !== saved.name || normPhone(mobile) !== saved.mobile;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitted(true);
    if (name.trim().length < 2) return document.getElementById("pd-name")?.focus();
    if (mobile.trim() && !isValidMobile(mobile)) return document.getElementById("pd-mobile")?.focus();
    setPending(true);
    setError(null);
    try {
      const nextName = name.trim();
      const nextMobile = normPhone(mobile);
      await apiFetch("/api/v1/auth/profile", {
        method: "PATCH",
        json: { name: nextName, mobile: nextMobile },
      });
      setSavedOverride({ key: propKey, name: nextName, mobile: nextMobile });
      toast.success("Details saved");
      setSubmitted(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="min-w-0 space-y-2">
          <Label htmlFor="pd-name">Full name</Label>
          <Input id="pd-name" autoComplete="name" value={name} onChange={(e) => setName(e.currentTarget.value)} aria-invalid={!!errors.name || undefined} aria-describedby={errors.name ? "pd-name-error" : undefined} />
          <FieldError id="pd-name-error" message={errors.name} />
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="pd-mobile">
            Phone <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Input id="pd-mobile" type="tel" inputMode="tel" autoComplete="tel" value={mobile} onChange={(e) => setMobile(e.currentTarget.value)} aria-invalid={!!errors.mobile || undefined} aria-describedby={errors.mobile ? "pd-mobile-error" : undefined} className="tabular" />
          <FieldError id="pd-mobile-error" message={errors.mobile} />
        </div>
        <div className="min-w-0 space-y-2 sm:col-span-2">
          <Label htmlFor="pd-email">Email</Label>
          <Input id="pd-email" value={email} readOnly aria-describedby="pd-email-hint" className="bg-surface-subtle" />
          <p id="pd-email-hint" className="text-sm text-muted-foreground">You sign in with this email. A MediLink super admin can change it if needed.</p>
        </div>
      </div>
      <FormMessage id="pd-message" error={error} />
      <div className="flex justify-end">
        <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={pending || !changed}>
          {pending && <Loader size="sm" label="Saving" className="text-current" />}
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
