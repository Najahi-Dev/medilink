"use client";

import { useState } from "react";
import { Building2, ClipboardList, Stethoscope } from "lucide-react";
import { FormMessage } from "@/components/auth/form-message";
import { ChoiceCards } from "@/components/forms/choice-cards";
import { SearchableList } from "@/components/forms/searchable-list";
import { TemporaryPassword } from "@/components/super-admin/clinic-admins/temporary-password";
import type { ClinicRef } from "@/components/super-admin/clinic-admins/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { ROLE_NAME, type BackendRole, type UserDetail } from "./types";

// Change a staff member's role and clinic (S5). The backend signs them out everywhere and, for a
// staff role, emails a new temporary password they must change at their next sign-in.

type StaffRole = "clinic_admin" | "doctor" | "receptionist";

export function ChangeRoleDialog({
  user,
  clinics,
  open,
  onOpenChange,
  onChanged,
}: {
  user: UserDetail;
  clinics: ClinicRef[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChanged: () => void;
}) {
  const currentClinic = user.clinics.find((clinic) => clinic.membershipActive)?.id ?? "";
  const [role, setRole] = useState<StaffRole | "">("");
  const [clinicId, setClinicId] = useState(currentClinic);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState<{ email?: string; temporaryPassword?: string } | null>(null);

  const reset = () => {
    setRole("");
    setClinicId(currentClinic);
    setError(null);
    setDone(null);
  };

  const close = () => {
    onOpenChange(false);
    reset();
  };

  const options = [
    { value: "clinic_admin" as const, label: "Clinic admin", icon: Building2, hint: "Runs one clinic" },
    // A doctor needs a doctor profile (specialty, fees). Only offer it when one already exists.
    ...(user.doctor ? [{ value: "doctor" as const, label: "Doctor", icon: Stethoscope, hint: "Uses their existing doctor profile" }] : []),
    { value: "receptionist" as const, label: "Reception", icon: ClipboardList, hint: "Bookings and check-in" },
  ];

  const save = async () => {
    if (!role) return setError("Choose the new role.");
    if (!clinicId) return setError("Choose the clinic for this role.");
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<{ data: { email?: string; temporaryPassword?: string } }>(`/api/v1/users/${user.id}/role`, {
        method: "PATCH",
        json: { role, clinicId },
      });
      setDone(result.data);
      onChanged();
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
        if (pending) return;
        onOpenChange(next);
        if (!next) reset();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{done ? "Role changed" : `Change ${user.name}'s role`}</DialogTitle>
          {!done && (
            <DialogDescription>
              Currently {ROLE_NAME[user.role as BackendRole]}. They&apos;ll be signed out everywhere and must choose a new password at their next sign-in.
            </DialogDescription>
          )}
        </DialogHeader>

        {done ? (
          done.email ? (
            <TemporaryPassword email={done.email} password={done.temporaryPassword} />
          ) : (
            <p className="text-muted-foreground">Their role is updated. They have no email address, so give them the new sign-in details in person.</p>
          )
        ) : (
          <div className="space-y-5">
            <ChoiceCards legend="New role" name={`role-${user.id}`} options={options} value={role} onChange={setRole} columns={options.length === 3 ? 3 : 2} />
            <SearchableList
              id={`role-clinic-${user.id}`}
              label="Clinic"
              options={clinics.map((clinic) => ({ value: clinic.id, label: `${clinic.name} (${clinic.code})` }))}
              value={clinicId}
              onChange={setClinicId}
              searchPlaceholder="Search clinics…"
              emptyText="No active clinic matches"
            />
            <FormMessage id={`role-${user.id}-message`} error={error} />
          </div>
        )}

        <DialogFooter>
          {done ? (
            <Button size="lg" onClick={close}>
              Done
            </Button>
          ) : (
            <>
              <Button variant="outline" size="lg" onClick={close} disabled={pending}>
                Keep current role
              </Button>
              <Button size="lg" onClick={save} disabled={pending}>
                {pending && <Loader size="sm" label="Saving" className="text-current" />}
                Change role
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
