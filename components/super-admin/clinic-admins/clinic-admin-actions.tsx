"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, KeyRound, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FormMessage } from "@/components/auth/form-message";
import { SearchableList } from "@/components/forms/searchable-list";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { TemporaryPassword } from "./temporary-password";
import type { ClinicAdminRow, ClinicRef } from "./types";

// Row actions (S4): Reassign clinic, Reset password, Deactivate / Reactivate.

function ReassignDialog({ admin, clinics }: { admin: ClinicAdminRow; clinics: ClinicRef[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [clinicId, setClinicId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const options = clinics.filter((clinic) => clinic.id !== admin.clinic?.id);

  const save = async () => {
    if (!clinicId) {
      setError("Choose the clinic they should manage.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<{ message: string }>(`/api/v1/clinic-admins/${admin.id}/clinic`, { method: "PATCH", json: { clinicId } });
      toast.success(`${admin.name}: ${result.message}`);
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setClinicId("");
          setError(null);
        }
      }}
    >
      <DialogTrigger render={<Button variant="ghost" size="icon" aria-label={`Reassign ${admin.name} to another clinic`} title="Reassign clinic" />}>
        <ArrowLeftRight aria-hidden className="text-brand" />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reassign {admin.name}</DialogTitle>
          <DialogDescription>
            {admin.clinic ? `Currently managing ${admin.clinic.name}. ` : ""}They&apos;ll be signed out and manage the new clinic from their next sign-in.
          </DialogDescription>
        </DialogHeader>
        <SearchableList
          id={`reassign-${admin.id}`}
          label="New clinic"
          options={options.map((clinic) => ({ value: clinic.id, label: `${clinic.name} (${clinic.code})` }))}
          value={clinicId}
          onChange={setClinicId}
          searchPlaceholder="Search clinics…"
          emptyText="No other active clinic"
        />
        <FormMessage id={`reassign-${admin.id}-message`} error={error} />
        <DialogFooter>
          <Button variant="outline" size="lg" onClick={() => setOpen(false)} disabled={pending}>
            Keep current clinic
          </Button>
          <Button size="lg" onClick={save} disabled={pending}>
            {pending && <Loader size="sm" label="Saving" className="text-current" />}
            Reassign
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ClinicAdminActions({ admin, clinics }: { admin: ClinicAdminRow; clinics: ClinicRef[] }) {
  const router = useRouter();
  const [reset, setReset] = useState<{ email: string; temporaryPassword?: string } | null>(null);

  const resetPassword = async () => {
    const result = await apiFetch<{ data: { email: string; temporaryPassword?: string } }>(`/api/v1/users/${admin.id}/reset-password`, { method: "POST" });
    setReset(result.data);
    router.refresh();
  };
  const setActive = async (isActive: boolean) => {
    await apiFetch(`/api/v1/users/${admin.id}/active`, { method: "PATCH", json: { isActive } });
    toast.success(isActive ? `${admin.name} can sign in again` : `${admin.name} deactivated`);
    router.refresh();
  };

  return (
    <div className="flex items-center justify-end gap-1">
      <ReassignDialog admin={admin} clinics={clinics} />

      <ConfirmDialog
        icon={KeyRound}
        trigger={
          <Button variant="ghost" size="icon" aria-label={`Reset password for ${admin.name}`} title="Reset password">
            <KeyRound aria-hidden className="text-status-pend-fg" />
          </Button>
        }
        title={`Reset ${admin.name}'s password?`}
        description="They'll be signed out everywhere and get a new temporary password by email. They must choose a new password at their next sign-in."
        confirmLabel="Reset password"
        cancelLabel="Keep current password"
        onConfirm={resetPassword}
      />
      <Dialog open={reset !== null} onOpenChange={(open) => !open && setReset(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Password reset</DialogTitle>
          </DialogHeader>
          {reset && <TemporaryPassword email={reset.email} password={reset.temporaryPassword} />}
          <DialogFooter>
            <Button size="lg" onClick={() => setReset(null)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {admin.isActive ? (
        <ConfirmDialog
          tone="destructive"
          icon={UserX}
          trigger={
            <Button variant="ghost" size="icon" aria-label={`Deactivate ${admin.name}`} title="Deactivate">
              <UserX aria-hidden className="text-destructive" />
            </Button>
          }
          title={`Deactivate ${admin.name}?`}
          description="They'll be signed out and can't sign in until reactivated. Their clinic keeps running; nothing is deleted."
          confirmLabel="Deactivate account"
          cancelLabel="Keep active"
          onConfirm={() => setActive(false)}
        />
      ) : (
        <ConfirmDialog
          icon={UserCheck}
          trigger={
            <Button variant="ghost" size="icon" aria-label={`Reactivate ${admin.name}`} title="Reactivate">
              <UserCheck aria-hidden className="text-status-avail-fg" />
            </Button>
          }
          title={`Reactivate ${admin.name}?`}
          description="They can sign in again with their existing password."
          confirmLabel="Reactivate account"
          cancelLabel="Keep inactive"
          onConfirm={() => setActive(true)}
        />
      )}
    </div>
  );
}
