"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { FormMessage } from "@/components/auth/form-message";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DateOfBirthInput, dateOfBirthFirstId, fromIsoDate, toIsoDate, type DateParts } from "@/components/forms/date-of-birth-input";
import { FieldError } from "@/components/forms/field-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { ApiError, apiFetch } from "@/lib/api/client";
import type { PatientDetail } from "./types";

// Edit a patient's name, date of birth and message choices, and deactivate / reactivate them (C6).
// PATCH /clinic/patients/:id and PATCH /patients/:id/active. Phone, email and NIC change through
// reception's verified flow (a code to the new number or email).

export function EditPatientButton({ patient }: { patient: PatientDetail }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size="lg" className="justify-start" onClick={() => setOpen(true)}>
        <Pencil aria-hidden className="text-brand" />
        Edit details
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent title={`Edit ${patient.name}`} description="Phone, email and NIC change at reception, with a code sent to the new number or email.">
          {open && <PatientForm patient={patient} onDone={() => setOpen(false)} />}
        </SheetContent>
      </Sheet>
    </>
  );
}

function PatientForm({ patient, onDone }: { patient: PatientDetail; onDone: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(patient.name);
  // Date of birth as three number fields (UI rules §5), never a calendar.
  const [dobParts, setDobParts] = useState<DateParts>(fromIsoDate(patient.dateOfBirth ? patient.dateOfBirth.slice(0, 10) : null));
  const dobTyped = Boolean(dobParts.day || dobParts.month || dobParts.year);
  const dob = toIsoDate(dobParts) ?? (dobTyped ? "invalid" : "");
  const [prefs, setPrefs] = useState(patient.notificationPreferences);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const errors = submitted
    ? {
        ...(name.trim().length < 2 && { name: "Enter the patient's full name." }),
        ...(dob && (dob === "invalid" || dob >= today || dob < "1900-01-01") && { dob: "Enter a real date of birth, e.g. 04 / 09 / 1986." }),
      }
    : {};

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (name.trim().length < 2) return document.getElementById("patient-name")?.focus();
    if (dob && (dob === "invalid" || dob >= today || dob < "1900-01-01")) return document.getElementById(dateOfBirthFirstId("patient-dob"))?.focus();
    setPending(true);
    setError(null);
    try {
      await apiFetch(`/api/v1/clinic/patients/${patient.id}`, {
        method: "PATCH",
        json: { name: name.trim(), ...(dob && { dateOfBirth: dob }), notificationPreferences: prefs },
      });
      toast.success("Patient saved");
      router.refresh();
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="patient-name">Full name</Label>
        <Input id="patient-name" value={name} maxLength={120} autoComplete="off" onChange={(e) => setName(e.currentTarget.value)} aria-invalid={errors.name ? true : undefined} aria-describedby={errors.name ? "patient-name-error" : undefined} />
        <FieldError id="patient-name-error" message={errors.name} />
      </div>
      <div className="space-y-2">
        <DateOfBirthInput idPrefix="patient-dob" value={dobParts} onChange={setDobParts} errorId="patient-dob-error" invalid={Boolean(errors.dob)} autoCompleteOff />
        <FieldError id="patient-dob-error" message={errors.dob} />
      </div>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">Messages they get about appointments</legend>
        {(
          [
            ["inApp", "In MediLink"],
            ["email", "Email"],
            ["sms", "SMS"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="flex min-h-12 cursor-pointer items-center gap-3">
            <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={prefs[key]} onChange={(e) => { const checked = e.currentTarget.checked; setPrefs((p) => ({ ...p, [key]: checked })); }} />
            <span>{label}</span>
          </label>
        ))}
        <p className="text-sm text-muted-foreground">Sign-in codes are always sent, whatever is chosen here.</p>
      </fieldset>
      <FormMessage id="patient-form-message" error={error} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" size="lg" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Loader size="sm" label="Saving" className="text-current" />}
          Save patient
        </Button>
      </div>
    </form>
  );
}

export function PatientStatusButton({ patient }: { patient: PatientDetail }) {
  const router = useRouter();
  const setActive = async (isActive: boolean) => {
    await apiFetch(`/api/v1/patients/${patient.id}/active`, { method: "PATCH", json: { isActive } });
    toast.success(isActive ? `${patient.name} can sign in again` : `${patient.name} is deactivated`);
    router.refresh();
  };
  return patient.isActive ? (
    <ConfirmDialog
      tone="destructive"
      icon={UserX}
      trigger={
        <Button variant="outline" size="lg" className="justify-start">
          <UserX aria-hidden className="text-destructive" />
          Deactivate patient
        </Button>
      }
      title={`Deactivate ${patient.name}?`}
      description="They're signed out and can't sign in or book online until reactivated. Their records and bookings stay as they are."
      confirmLabel="Deactivate patient"
      cancelLabel="Keep active"
      onConfirm={() => setActive(false)}
    />
  ) : (
    <ConfirmDialog
      icon={UserCheck}
      trigger={
        <Button variant="outline" size="lg" className="justify-start">
          <UserCheck aria-hidden className="text-status-avail-fg" />
          Reactivate patient
        </Button>
      }
      title={`Reactivate ${patient.name}?`}
      description="They can sign in and book again with their Patient ID."
      confirmLabel="Reactivate patient"
      cancelLabel="Keep deactivated"
      onConfirm={() => setActive(true)}
    />
  );
}
