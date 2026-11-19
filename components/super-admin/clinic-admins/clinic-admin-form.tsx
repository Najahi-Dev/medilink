"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, CircleSlash } from "lucide-react";
import { FormMessage } from "@/components/auth/form-message";
import { ChoiceCards } from "@/components/forms/choice-cards";
import { FieldError } from "@/components/forms/field-error";
import { SearchableList } from "@/components/forms/searchable-list";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { isValidEmail, isValidMobile, isValidNic, normaliseMobile, normaliseNic } from "@/lib/identity";
import { TemporaryPassword } from "./temporary-password";
import type { ClinicRef } from "./types";

// Create a clinic admin (S4): the backend generates a temporary password, emails it and forces a
// change at first sign-in.

type Field = "name" | "email" | "mobile" | "nic" | "clinic";
const ORDER: Field[] = ["name", "email", "mobile", "nic", "clinic"];

export function ClinicAdminForm({ clinics, onDone }: { clinics: ClinicRef[]; onDone: () => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [nic, setNic] = useState("");
  const [clinicId, setClinicId] = useState("");
  const [status, setStatus] = useState<"active" | "inactive">("active");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [created, setCreated] = useState<{ email: string; temporaryPassword?: string } | null>(null);

  const validate = (): Partial<Record<Field, string>> => ({
    ...(name.trim().length < 2 && { name: "Enter their full name." }),
    ...(!isValidEmail(email) && { email: "Enter their work email - they sign in with it." }),
    ...(!isValidMobile(mobile) && { mobile: "Enter their phone number, e.g. 077 123 4567." }),
    ...(nic.trim() && !isValidNic(nic) && { nic: "Enter a valid NIC (9 digits with V or X, or 12 digits), or leave it empty." }),
    ...(!clinicId && { clinic: "Choose the clinic they will manage." }),
  });
  const errors = submitted ? validate() : {};

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitted(true);
    const found = validate();
    const first = ORDER.find((field) => found[field]);
    if (first) return document.getElementById(`ca-${first}`)?.focus();
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<{ data: { user: { email: string }; temporaryPassword?: string } }>("/api/v1/staff/clinic-admins", {
        method: "POST",
        json: {
          name: name.trim(),
          email: email.trim(),
          mobile: normaliseMobile(mobile),
          ...(nic.trim() ? { nic: normaliseNic(nic) } : {}),
          clinicId,
          isActive: status === "active",
        },
      });
      setCreated({ email: result.data.user.email, temporaryPassword: result.data.temporaryPassword });
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  if (created) {
    return (
      <div className="space-y-5">
        <TemporaryPassword email={created.email} password={created.temporaryPassword} />
        <div className="flex justify-end">
          <Button size="lg" className="w-full sm:w-auto" onClick={onDone}>
            Done
          </Button>
        </div>
      </div>
    );
  }

  const a11y = (id: Field) => ({ "aria-invalid": errors[id] ? true : undefined, "aria-describedby": errors[id] ? `ca-${id}-error` : undefined });
  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="ca-name">Full name</Label>
        <Input id="ca-name" value={name} onChange={(e) => setName(e.currentTarget.value)} autoComplete="off" {...a11y("name")} />
        <FieldError id="ca-name-error" message={errors.name} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="ca-email">Email</Label>
        <Input id="ca-email" type="email" inputMode="email" autoComplete="off" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => setEmail(e.currentTarget.value)} {...a11y("email")} />
        <p className="text-sm text-muted-foreground">They sign in with this email. The temporary password is sent here.</p>
        <FieldError id="ca-email-error" message={errors.email} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="min-w-0 space-y-2">
          <Label htmlFor="ca-mobile">Phone</Label>
          <Input id="ca-mobile" type="tel" inputMode="tel" autoComplete="off" value={mobile} onChange={(e) => setMobile(e.currentTarget.value)} className="tabular" {...a11y("mobile")} />
          <FieldError id="ca-mobile-error" message={errors.mobile} />
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="ca-nic">
            NIC <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Input id="ca-nic" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={nic} onChange={(e) => setNic(e.currentTarget.value.toUpperCase())} className="tabular" {...a11y("nic")} />
          <FieldError id="ca-nic-error" message={errors.nic} />
        </div>
      </div>
      <div>
        <SearchableList
          id="ca-clinic"
          label="Clinic"
          options={clinics.map((clinic) => ({ value: clinic.id, label: `${clinic.name} (${clinic.code})` }))}
          value={clinicId}
          onChange={setClinicId}
          searchPlaceholder="Search clinics…"
          emptyText="No active clinic matches"
          invalid={Boolean(errors.clinic)}
          errorId="ca-clinic-error"
        />
        <FieldError id="ca-clinic-error" message={errors.clinic} />
      </div>
      <ChoiceCards
        legend="Status"
        name="ca-status"
        value={status}
        onChange={setStatus}
        options={[
          { value: "active", label: "Active", icon: CircleCheck, hint: "Can sign in now" },
          { value: "inactive", label: "Inactive", icon: CircleSlash, hint: "Created, but can't sign in yet" },
        ]}
      />
      <FormMessage id="ca-message" error={error} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" size="lg" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Loader size="sm" label="Creating account" className="text-current" />}
          {pending ? "Creating…" : "Create account"}
        </Button>
      </div>
    </form>
  );
}
