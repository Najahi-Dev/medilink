"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api/client";
import { formatCount } from "@/lib/format";

// Super admin "delete forever" actions (backend: controllers/deletionController.js). Each one opens
// the standard confirm dialog, shows what will happen, and needs DELETE typed to confirm. Errors
// from the API (e.g. upcoming appointments, clinic not empty) show inside the dialog.

const plural = (n: number, one: string, many = `${one}s`) => `${formatCount(n)} ${n === 1 ? one : many}`;
export const DELETE_WORD = "DELETE";

function useImpact<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    apiFetch<{ data: T }>(url)
      .then((r) => alive && setData(r.data))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [url]);
  return { data, failed };
}

type UserImpact = { appointments: number; records: number; payments: number; upcoming: number; role: string };

function UserImpactSummary({ id }: { id: string }) {
  const { data, failed } = useImpact<UserImpact>(`/api/v1/admin-data/users/${id}/delete-impact`);
  if (failed) return <p className="text-sm text-muted-foreground">We couldn&apos;t load what this affects. You can still continue.</p>;
  if (!data) return <div className="h-28 animate-pulse rounded-xl bg-muted" aria-label="Loading what this affects" />;
  return (
    <ul className="tabular space-y-1.5 rounded-xl border bg-surface-subtle p-4 text-sm">
      <li>
        <strong>Erased for good:</strong> name, NIC, phone, email, date of birth, address, notes, photo and sign-in details.
      </li>
      <li>
        <strong>Kept, shown as &quot;Deleted user&quot;:</strong> {plural(data.appointments, "appointment")}, {plural(data.records, "visit note")}
        {data.role === "patient" ? `, ${plural(data.payments, "payment")}` : ""}, so clinic records and reports stay correct.
      </li>
      {data.upcoming > 0 && (
        <li className="font-semibold text-destructive">
          {plural(data.upcoming, "upcoming appointment")} must be cancelled or moved first.
        </li>
      )}
    </ul>
  );
}

export function DeleteUserButton({ id, name, onDeleted }: { id: string; name: string; onDeleted?: () => void }) {
  const router = useRouter();
  const remove = async () => {
    await apiFetch(`/api/v1/admin-data/users/${id}`, { method: "DELETE", json: { confirm: DELETE_WORD } });
    toast.success(`${name}'s account was deleted`);
    onDeleted?.();
    router.refresh();
  };
  return (
    <ConfirmDialog
      tone="destructive"
      icon={Trash2}
      trigger={
        <Button variant="outline" size="lg" className="justify-start border-destructive/40 text-destructive">
          <Trash2 aria-hidden />
          Delete account
        </Button>
      }
      title={`Delete ${name}'s account?`}
      description="This can't be undone. Their personal details are erased and the account can never sign in again."
      confirmLabel="Delete account forever"
      cancelLabel="Keep account"
      requireText={DELETE_WORD}
      onConfirm={remove}
    >
      <UserImpactSummary id={id} />
    </ConfirmDialog>
  );
}

type ClinicImpact = { appointments: number; patients: number; staff: number; doctors: number; deletable: boolean };

function ClinicImpactSummary({ id }: { id: string }) {
  const { data, failed } = useImpact<ClinicImpact>(`/api/v1/admin-data/clinics/${id}/delete-impact`);
  if (failed) return <p className="text-sm text-muted-foreground">We couldn&apos;t load what this affects. You can still continue.</p>;
  if (!data) return <div className="h-24 animate-pulse rounded-xl bg-muted" aria-label="Loading what this affects" />;
  if (!data.deletable) {
    return (
      <div className="tabular space-y-1.5 rounded-xl border border-dashed border-destructive/50 bg-surface-subtle p-4 text-sm">
        <p className="font-semibold">This clinic can&apos;t be deleted because it isn&apos;t empty:</p>
        <p>
          {plural(data.appointments, "appointment")}, {plural(data.patients, "patient")}, {plural(data.staff, "staff account")}, {plural(data.doctors, "doctor")}.
        </p>
        <p className="text-muted-foreground">Deactivate it instead: it stops taking bookings and nothing is lost.</p>
      </div>
    );
  }
  return (
    <p className="rounded-xl border bg-surface-subtle p-4 text-sm">
      The clinic is empty. Its services, opening hours, settings, open slots, tickets and chats are deleted with it.
    </p>
  );
}

export function DeleteClinicButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const remove = async () => {
    await apiFetch(`/api/v1/admin-data/clinics/${id}`, { method: "DELETE", json: { confirm: DELETE_WORD } });
    toast.success(`${name} was deleted`);
    router.refresh();
  };
  return (
    <ConfirmDialog
      tone="destructive"
      icon={Trash2}
      trigger={
        <Button variant="ghost" size="icon" aria-label={`Delete ${name} forever`} title="Delete forever">
          <Trash2 aria-hidden className="text-destructive" />
        </Button>
      }
      title={`Delete ${name} forever?`}
      description="This can't be undone. Only an empty clinic can be deleted."
      confirmLabel="Delete clinic forever"
      cancelLabel="Keep clinic"
      requireText={DELETE_WORD}
      onConfirm={remove}
    >
      <ClinicImpactSummary id={id} />
    </ConfirmDialog>
  );
}
