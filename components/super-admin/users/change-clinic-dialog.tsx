"use client";

import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { FormMessage } from "@/components/auth/form-message";
import { SearchableList } from "@/components/forms/searchable-list";
import type { ClinicRef } from "@/components/super-admin/clinic-admins/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatCount } from "@/lib/format";
import { ROLE_NAME, type BackendRole, type UserDetail } from "./types";

// Move a staff member to another clinic, keeping their role (S5). They're signed out everywhere.
// Doctors: upcoming bookings must be cancelled (patients are told), and their schedule and
// services at the old clinic are switched off for the new clinic admin to set up again.

export function ChangeClinicDialog({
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
  const current = user.clinics.find((clinic) => clinic.membershipActive);
  const choices = clinics.filter((clinic) => clinic.id !== current?.id);
  const upcoming = user.doctor?.upcomingAppointments ?? 0;
  const [clinicId, setClinicId] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const reset = () => {
    setClinicId("");
    setConfirmCancel(false);
    setError(null);
  };

  const save = async () => {
    if (!clinicId) return setError("Choose the clinic they're moving to.");
    if (upcoming > 0 && !confirmCancel) return setError("Confirm that their upcoming appointments can be cancelled.");
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<{ message: string; data: { cancelledAppointments: number } }>(`/api/v1/users/${user.id}/clinic`, {
        method: "PATCH",
        json: { clinicId, ...(upcoming > 0 ? { strategy: "cancel" } : {}) },
      });
      const cancelled = result.data.cancelledAppointments;
      toast.success(result.message, {
        description: cancelled ? `${formatCount(cancelled)} ${cancelled === 1 ? "appointment" : "appointments"} cancelled and the patients told.` : undefined,
      });
      onOpenChange(false);
      reset();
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
          <DialogTitle>Change {user.name}&apos;s clinic</DialogTitle>
          <DialogDescription>
            {current ? `Now at ${current.name}. ` : ""}They stay a {ROLE_NAME[user.role as BackendRole].toLowerCase()} and are signed out everywhere, so they sign in again at the new clinic.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {user.doctor && (
            <Alert variant="warning">
              <TriangleAlert aria-hidden />
              <AlertTitle>What happens to their work at {current?.name ?? "the old clinic"}</AlertTitle>
              <AlertDescription>
                <span className="block">
                  Their weekly schedule, open time slots and services there are switched off. The new clinic admin sets up their schedule and services.
                </span>
                {upcoming > 0 && (
                  <span className="mt-1 block font-semibold">
                    They have {formatCount(upcoming)} upcoming {upcoming === 1 ? "appointment" : "appointments"}. These are cancelled and the patients told.
                  </span>
                )}
              </AlertDescription>
            </Alert>
          )}

          {choices.length ? (
            <SearchableList
              id={`clinic-move-${user.id}`}
              label="New clinic"
              options={choices.map((clinic) => ({ value: clinic.id, label: `${clinic.name} (${clinic.code})` }))}
              value={clinicId}
              onChange={setClinicId}
              searchPlaceholder="Search clinics…"
              emptyText="No active clinic matches"
            />
          ) : (
            <p className="text-muted-foreground">There is no other active clinic to move them to.</p>
          )}

          {upcoming > 0 && (
            <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border border-border-strong p-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
              <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-primary" checked={confirmCancel} onChange={(e) => setConfirmCancel(e.currentTarget.checked)} />
              <span>
                Cancel their {formatCount(upcoming)} upcoming {upcoming === 1 ? "appointment" : "appointments"} and tell the patients
              </span>
            </label>
          )}

          <FormMessage id={`clinic-move-${user.id}-message`} error={error} />
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            size="lg"
            onClick={() => {
              onOpenChange(false);
              reset();
            }}
            disabled={pending}
          >
            Keep current clinic
          </Button>
          <Button size="lg" onClick={save} disabled={pending || !choices.length}>
            {pending && <Loader size="sm" label="Moving" className="text-current" />}
            Move to new clinic
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
