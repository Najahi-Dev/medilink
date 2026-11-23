"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, Pencil, Power, PowerOff } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { apiFetch } from "@/lib/api/client";
import { formatCount } from "@/lib/format";
import { DeleteClinicButton } from "@/components/super-admin/delete-forever";
import { ClinicDetails } from "./clinic-details";
import { ClinicForm } from "./clinic-form";
import type { ClinicSummary } from "./types";

// Row actions for a clinic: View, Edit, and Deactivate (type the name to confirm) or Reactivate.

type Impact = {
  staff: { clinicAdmins: number; receptionists: number; doctors: number };
  activeDoctors: number;
  futureAppointments: number;
  linkedPatients: number;
};

const plural = (count: number, one: string, many = `${one}s`) => `${formatCount(count)} ${count === 1 ? one : many}`;

/** Loads what deactivating would affect when the confirm dialog opens. */
function ImpactSummary({ clinicId }: { clinicId: string }) {
  const [impact, setImpact] = useState<Impact | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    apiFetch<{ data: Impact }>(`/api/v1/clinics/${clinicId}/impact`)
      .then((result) => alive && setImpact(result.data))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [clinicId]);

  if (failed) return <p className="text-sm text-muted-foreground">We couldn&apos;t load the impact summary. You can still continue.</p>;
  if (!impact) return <div className="h-24 animate-pulse rounded-xl bg-muted" aria-label="Loading what this affects" />;
  const staff = impact.staff.clinicAdmins + impact.staff.receptionists + impact.staff.doctors;
  return (
    <ul className="tabular space-y-1.5 rounded-xl border bg-surface-subtle p-4 text-sm">
      <li>
        <strong>{plural(staff, "staff account")}</strong> ({plural(impact.staff.clinicAdmins, "admin")}, {plural(impact.staff.receptionists, "receptionist")},{" "}
        {plural(impact.activeDoctors, "doctor")}) will be signed out and lose access.
      </li>
      <li>
        <strong>{plural(impact.futureAppointments, "future appointment")}</strong>
        {impact.futureAppointments ? " will be cancelled and the patients notified." : " - nothing to cancel."}
      </li>
      <li>{plural(impact.linkedPatients, "patient")} keep their accounts and history.</li>
      <li>You can reactivate the clinic later; staff access is restored then.</li>
    </ul>
  );
}

export function ClinicActions({ clinic }: { clinic: ClinicSummary }) {
  const router = useRouter();
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const deactivate = async () => {
    await apiFetch(`/api/v1/clinics/${clinic._id}`, { method: "DELETE", json: { strategy: "cancel" } });
    toast.success(`${clinic.name} deactivated`);
    router.refresh();
  };
  const reactivate = async () => {
    await apiFetch(`/api/v1/clinics/${clinic._id}/active`, { method: "PATCH", json: { isActive: true } });
    toast.success(`${clinic.name} reactivated`);
    router.refresh();
  };

  return (
    <div className="flex items-center justify-end gap-1">
      <Sheet open={viewOpen} onOpenChange={setViewOpen}>
        <SheetTrigger render={<Button variant="ghost" size="icon" aria-label={`View ${clinic.name}`} title="View" />}>
          <Eye aria-hidden className="text-brand" />
        </SheetTrigger>
        <SheetContent title={clinic.name} description="Clinic details">
          <ClinicDetails clinic={clinic} />
        </SheetContent>
      </Sheet>

      <Sheet open={editOpen} onOpenChange={setEditOpen}>
        <SheetTrigger render={<Button variant="ghost" size="icon" aria-label={`Edit ${clinic.name}`} title="Edit" />}>
          <Pencil aria-hidden className="text-status-pend-fg" />
        </SheetTrigger>
        <SheetContent title={`Edit ${clinic.name}`} description="Changes apply straight away.">
          <ClinicForm clinic={clinic} onDone={() => setEditOpen(false)} />
        </SheetContent>
      </Sheet>

      {clinic.isActive ? (
        <ConfirmDialog
          tone="destructive"
          icon={PowerOff}
          trigger={
            <Button variant="ghost" size="icon" aria-label={`Deactivate ${clinic.name}`} title="Deactivate">
              <PowerOff aria-hidden className="text-destructive" />
            </Button>
          }
          title={`Deactivate ${clinic.name}?`}
          description="The clinic stops taking bookings and its staff can no longer sign in. Nothing is deleted."
          confirmLabel="Deactivate clinic"
          cancelLabel="Keep clinic active"
          requireText={clinic.name}
          onConfirm={deactivate}
        >
          <ImpactSummary clinicId={clinic._id} />
        </ConfirmDialog>
      ) : (
        <ConfirmDialog
          icon={Power}
          trigger={
            <Button variant="ghost" size="icon" aria-label={`Reactivate ${clinic.name}`} title="Reactivate">
              <Power aria-hidden className="text-status-avail-fg" />
            </Button>
          }
          title={`Reactivate ${clinic.name}?`}
          description="The clinic can take bookings again, and staff who lost access when it was deactivated can sign in again."
          confirmLabel="Reactivate clinic"
          cancelLabel="Keep inactive"
          onConfirm={reactivate}
        />
      )}
      <DeleteClinicButton id={clinic._id} name={clinic.name} />
    </div>
  );
}
