"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Settings2, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { FormMessage } from "@/components/auth/form-message";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FieldError } from "@/components/forms/field-error";
import { TemporaryPassword } from "@/components/super-admin/clinic-admins/temporary-password";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatDateTime } from "@/lib/format";
import { isValidEmail, isValidMobile, normaliseMobile } from "@/lib/identity";
import { StaffSecurityActions } from "./security-actions";
import { AccountStateBadge } from "./staff-badges";
import type { StaffRow } from "./types";

// Reception accounts (C5): add (temporary password by email), edit name and phone, reset password,
// sign out everywhere, deactivate / reactivate. /clinic/reception and /clinic/staff/:userId/*.

type Field = "name" | "email" | "mobile" | "nic";

function ReceptionForm({ person, onDone, onCreated }: { person?: StaffRow; onDone: () => void; onCreated?: (r: { email: string; temporaryPassword?: string }) => void }) {
  const router = useRouter();
  const [name, setName] = useState(person?.name ?? "");
  const [email, setEmail] = useState(person?.email ?? "");
  const [mobile, setMobile] = useState(person?.mobile ?? "");
  const [nic, setNic] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const validate = (): Partial<Record<Field, string>> => ({
    ...(name.trim().length < 2 && { name: "Enter their full name." }),
    ...(!person && !isValidEmail(email) && { email: "Enter their email address. They sign in with it." }),
    ...(mobile.trim() && !isValidMobile(mobile) && { mobile: "Enter a phone number like 077 123 4567, or leave it empty." }),
    ...(!person && nic.trim() && !/^\d{9}[VvXx]$|^\d{12}$/.test(nic.trim()) && { nic: "Enter an NIC like 851234567V or 198512345678, or leave it empty." }),
  });
  const errors = submitted ? validate() : {};
  const a11y = (id: Field) => ({ "aria-invalid": errors[id] ? true : undefined, "aria-describedby": errors[id] ? `reception-${id}-error` : undefined });

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitted(true);
    const first = (["name", "email", "mobile", "nic"] as Field[]).find((f) => validate()[f]);
    if (first) return document.getElementById(`reception-${first}`)?.focus();
    setPending(true);
    setError(null);
    try {
      const body = {
        name: name.trim(),
        mobile: mobile.trim() ? normaliseMobile(mobile) : "",
        ...(!person && { email: email.trim(), ...(nic.trim() && { nic: nic.trim() }) }),
      };
      const result = await apiFetch<{ data: { email: string; temporaryPassword?: string } }>(person ? `/api/v1/clinic/reception/${person.id}` : "/api/v1/clinic/reception", {
        method: person ? "PATCH" : "POST",
        json: body,
      });
      router.refresh();
      if (person) {
        toast.success(`${body.name} saved`);
        onDone();
      } else onCreated?.(result.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
      setPending(false);
    }
  }

  const field = (id: Field, label: React.ReactNode, input: React.ReactNode, hint?: string) => (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={`reception-${id}`}>{label}</Label>
      {input}
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      <FieldError id={`reception-${id}-error`} message={errors[id]} />
    </div>
  );
  const optional = (text: string) => (
    <>
      {text} <span className="font-normal text-muted-foreground">(optional)</span>
    </>
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {field("name", "Full name", <Input id="reception-name" value={name} maxLength={120} autoComplete="off" onChange={(e) => setName(e.currentTarget.value)} {...a11y("name")} />)}
      {person ? (
        <p className="text-sm text-muted-foreground">
          Signs in with <span className="font-medium text-foreground">{person.email}</span>. Only a super admin can change it.
        </p>
      ) : (
        field(
          "email",
          "Email",
          <Input id="reception-email" type="email" inputMode="email" autoComplete="off" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => setEmail(e.currentTarget.value)} {...a11y("email")} />,
          "They sign in with this. Their temporary password is sent here.",
        )
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        {field("mobile", optional("Phone"), <Input id="reception-mobile" type="tel" inputMode="tel" autoComplete="off" value={mobile} onChange={(e) => setMobile(e.currentTarget.value)} className="tabular" {...a11y("mobile")} />)}
        {!person && field("nic", optional("NIC"), <Input id="reception-nic" value={nic} autoComplete="off" onChange={(e) => setNic(e.currentTarget.value.toUpperCase())} className="font-mono" {...a11y("nic")} />)}
      </div>
      <FormMessage id="reception-form-message" error={error} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" size="lg" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Loader size="sm" label="Saving" className="text-current" />}
          {person ? "Save" : "Add reception account"}
        </Button>
      </div>
    </form>
  );
}

export function AddReceptionButton() {
  const [open, setOpen] = useState(false);
  const [created, setCreated] = useState<{ email: string; temporaryPassword?: string } | null>(null);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus aria-hidden />
        Add reception
      </Button>
      <Sheet
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setCreated(null);
        }}
      >
        <SheetContent title={created ? "Reception account added" : "Add a reception account"} description={created ? undefined : "For front-desk staff who book, check in and register patients."}>
          {created ? (
            <div className="space-y-5">
              <TemporaryPassword email={created.email} password={created.temporaryPassword} />
              <div className="flex justify-end">
                <Button size="lg" onClick={() => setOpen(false)}>
                  Done
                </Button>
              </div>
            </div>
          ) : (
            open && <ReceptionForm onDone={() => setOpen(false)} onCreated={setCreated} />
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}

/** One "Manage" button per reception row: a side panel with their details and every account action. */
export function ReceptionRowActions({ person }: { person: StaffRow }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const inactive = person.state === "inactive";
  const setActive = async (isActive: boolean) => {
    const result = await apiFetch<{ message: string }>(`/api/v1/clinic/reception/${person.id}/active`, { method: "PATCH", json: { isActive } });
    toast.success(result.message);
    router.refresh();
    setOpen(false);
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="h-12 pointer-fine:h-9"
        onClick={() => {
          setEditing(false);
          setOpen(true);
        }}
        aria-label={`Manage ${person.name}`}
      >
        <Settings2 aria-hidden />
        Manage
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent title={editing ? `Edit ${person.name}` : person.name} description={editing ? undefined : "Reception account"}>
          {editing ? (
            <ReceptionForm person={person} onDone={() => setEditing(false)} />
          ) : (
            <div className="space-y-6">
              <dl className="divide-y">
                {[
                  ["Email", person.email ?? "-"],
                  ["Phone", person.mobile ?? "-"],
                  ["Last sign-in", person.lastLoginAt ? formatDateTime(person.lastLoginAt) : "Never"],
                ].map(([label, value]) => (
                  <div key={label} className="grid gap-0.5 py-2.5 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-4">
                    <dt className="text-sm text-muted-foreground">{label}</dt>
                    <dd className="min-w-0 break-words tabular">{value}</dd>
                  </div>
                ))}
                <div className="grid gap-0.5 py-2.5 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-4">
                  <dt className="text-sm text-muted-foreground">Status</dt>
                  <dd>
                    <AccountStateBadge state={person.state} />
                  </dd>
                </div>
              </dl>
              <div className="grid gap-2 sm:grid-cols-2">
                <Button variant="outline" size="lg" className="justify-start" onClick={() => setEditing(true)}>
                  <Pencil aria-hidden className="text-brand" />
                  Edit details
                </Button>
                {!inactive && <StaffSecurityActions userId={person.id} name={person.name} />}
                {inactive ? (
                  <ConfirmDialog
                    icon={UserCheck}
                    trigger={
                      <Button variant="outline" size="lg" className="justify-start">
                        <UserCheck aria-hidden className="text-status-avail-fg" />
                        Reactivate
                      </Button>
                    }
                    title={`Reactivate ${person.name}?`}
                    description="They can sign in again with their existing password."
                    confirmLabel="Reactivate"
                    cancelLabel="Keep inactive"
                    onConfirm={() => setActive(true)}
                  />
                ) : (
                  <ConfirmDialog
                    tone="destructive"
                    icon={UserX}
                    trigger={
                      <Button variant="outline" size="lg" className="justify-start">
                        <UserX aria-hidden className="text-destructive" />
                        Deactivate
                      </Button>
                    }
                    title={`Deactivate ${person.name}?`}
                    description="They're signed out everywhere and can't sign in until you reactivate them. Bookings they made stay as they are."
                    confirmLabel="Deactivate"
                    cancelLabel="Keep active"
                    onConfirm={() => setActive(false)}
                  />
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
