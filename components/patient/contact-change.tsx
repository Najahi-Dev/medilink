"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Mail, Phone, Send } from "lucide-react";
import { toast } from "sonner";
import { FormMessage } from "@/components/auth/form-message";
import { OtpInput } from "@/components/auth/otp-input";
import { FieldError } from "@/components/forms/field-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { isValidEmail, isValidMobile, normaliseMobile } from "@/lib/identity";

// Change my mobile number or email (P16): a code goes to the NEW contact, so only its owner can
// confirm it. POST /auth/patients/contact/otp, then /contact/verify with the same value.

type Field = "mobile" | "email";

export function ContactChange({ mobile, email }: { mobile: string | null; email: string | null }) {
  const [editing, setEditing] = useState<Field | null>(null);
  return (
    <div className="space-y-3">
      <ContactRow field="mobile" icon={Phone} label="Mobile number" value={mobile} editing={editing === "mobile"} onEdit={() => setEditing("mobile")} onDone={() => setEditing(null)} />
      <ContactRow field="email" icon={Mail} label="Email" value={email} editing={editing === "email"} onEdit={() => setEditing("email")} onDone={() => setEditing(null)} />
    </div>
  );
}

function ContactRow({ field, icon: Icon, label, value, editing, onEdit, onDone }: { field: Field; icon: typeof Phone; label: string; value: string | null; editing: boolean; onEdit: () => void; onDone: () => void }) {
  const router = useRouter();
  const [next, setNext] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = field === "email" ? isValidEmail(next) : isValidMobile(next);
  const id = `contact-${field}`;
  const fail = (err: unknown) => setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
  const value_ = () => (field === "email" ? next.trim().toLowerCase() : normaliseMobile(next));

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!valid) return document.getElementById(id)?.focus();
    setPending(true);
    setError(null);
    try {
      await apiFetch("/api/v1/auth/patients/contact/otp", { method: "POST", json: { field, value: value_() } });
      setSent(value_());
      setCode("");
    } catch (err) {
      fail(err);
    } finally {
      setPending(false);
    }
  };
  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length !== 6) return setError("Enter the 6-digit code we sent.");
    setPending(true);
    setError(null);
    try {
      await apiFetch("/api/v1/auth/patients/contact/verify", { method: "POST", json: { field, value: sent, otp: code } });
      toast.success(field === "email" ? "Email changed" : "Mobile number changed");
      setSent(null);
      setNext("");
      setSubmitted(false);
      onDone();
      router.refresh();
    } catch (err) {
      fail(err);
    } finally {
      setPending(false);
    }
  };
  const cancel = () => {
    setSent(null);
    setNext("");
    setError(null);
    setSubmitted(false);
    onDone();
  };

  return (
    <div className="rounded-xl border p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex min-w-0 items-center gap-3">
          <Icon className="size-5 shrink-0 text-brand" aria-hidden />
          <span className="min-w-0">
            <span className="block text-sm text-muted-foreground">{label}</span>
            <span className="block font-medium break-all tabular">{value ?? "Not added"}</span>
          </span>
        </p>
        {!editing && (
          <Button variant="outline" onClick={onEdit}>
            {value ? "Change" : "Add"}
          </Button>
        )}
      </div>
      {editing &&
        (sent ? (
          <form onSubmit={verify} noValidate className="mt-4 space-y-3 border-t pt-4">
            <p className="text-sm">
              We sent a code to <span className="font-medium break-all tabular">{sent}</span>. It expires in a few minutes.
            </p>
            <p id={`${id}-code`} className="text-sm font-medium">
              6-digit code
            </p>
            <OtpInput value={code} onChange={setCode} labelledBy={`${id}-code`} />
            <FormMessage id={`${id}-message`} error={error} />
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button type="button" variant="ghost" onClick={cancel} disabled={pending}>
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending && <Loader size="sm" label="Checking" className="text-current" />}
                Confirm change
              </Button>
            </div>
          </form>
        ) : (
          <form onSubmit={send} noValidate className="mt-4 space-y-3 border-t pt-4">
            <div className="space-y-2">
              <Label htmlFor={id}>{field === "email" ? "New email" : "New mobile number"}</Label>
              <Input
                id={id}
                type={field === "email" ? "email" : "tel"}
                inputMode={field === "email" ? "email" : "tel"}
                autoComplete={field === "email" ? "email" : "tel"}
                autoCapitalize="none"
                spellCheck={false}
                placeholder={field === "email" ? "name@example.com" : "077 123 4567"}
                value={next}
                onChange={(e) => setNext(e.currentTarget.value)}
                aria-invalid={submitted && !valid ? true : undefined}
                aria-describedby={submitted && !valid ? `${id}-error` : undefined}
                className="tabular sm:max-w-80"
              />
              <FieldError id={`${id}-error`} message={submitted && !valid ? (field === "email" ? "Enter an email like name@example.com." : "Enter a mobile number like 077 123 4567.") : null} />
            </div>
            <FormMessage id={`${id}-message`} error={error} />
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button type="button" variant="ghost" onClick={cancel} disabled={pending}>
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? <Loader size="sm" label="Sending" className="text-current" /> : <Send aria-hidden />}
                Send code
              </Button>
            </div>
          </form>
        ))}
    </div>
  );
}
