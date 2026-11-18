"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { TemporaryPassword } from "@/components/super-admin/clinic-admins/temporary-password";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { apiFetch } from "@/lib/api/client";
import { formatCount } from "@/lib/format";
import { DoctorForm } from "./doctor-form";
import type { DoctorRow, Option } from "./types";

// Add doctor (sheet with the form, then the temporary password), Edit doctor, and Deactivate /
// Reactivate (CA-3). Deactivating cancels the doctor's upcoming appointments (patients are told).

export function AddDoctorButton({ specializations, services }: { specializations: Option[]; services: Option[] }) {
  const [open, setOpen] = useState(false);
  const [created, setCreated] = useState<{ email: string; temporaryPassword?: string } | null>(null);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus aria-hidden />
        Add doctor
      </Button>
      <Sheet
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setCreated(null);
        }}
      >
        <SheetContent title={created ? "Doctor added" : "Add a doctor"} description={created ? undefined : "They get an email with a temporary password and set their own at first sign-in."}>
          {created ? (
            <div className="space-y-5">
              <TemporaryPassword email={created.email} password={created.temporaryPassword} />
              <p className="text-sm text-muted-foreground">Next, set their weekly hours on the Schedules page so patients can book them.</p>
              <div className="flex justify-end">
                <Button size="lg" onClick={() => setOpen(false)}>
                  Done
                </Button>
              </div>
            </div>
          ) : (
            open && <DoctorForm specializations={specializations} services={services} onDone={() => setOpen(false)} onCreated={setCreated} />
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}

export function EditDoctorButton({ doctor, specializations, services }: { doctor: DoctorRow; specializations: Option[]; services: Option[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size="lg" className="justify-start" onClick={() => setOpen(true)}>
        <Pencil aria-hidden className="text-brand" />
        Edit details
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent title={`Edit ${doctor.name}`}>
          {open && <DoctorForm doctor={doctor} specializations={specializations} services={services} onDone={() => setOpen(false)} />}
        </SheetContent>
      </Sheet>
    </>
  );
}

export function DoctorStatusAction({ doctor }: { doctor: DoctorRow }) {
  const router = useRouter();
  if (doctor.state !== "inactive") {
    const n = doctor.upcomingAppointments;
    return (
      <ConfirmDialog
        tone="destructive"
        icon={UserX}
        trigger={
          <Button variant="outline" size="lg" className="justify-start">
            <UserX aria-hidden className="text-destructive" />
            Deactivate doctor
          </Button>
        }
        title={`Deactivate ${doctor.name}?`}
        description={
          n > 0
            ? `They're signed out and can't sign in or be booked. Their ${formatCount(n)} upcoming ${n === 1 ? "appointment is" : "appointments are"} cancelled and the patients told. Nothing is deleted.`
            : "They're signed out and can't sign in or be booked until you reactivate them. Nothing is deleted."
        }
        requireText={n > 0 ? doctor.name : undefined}
        confirmLabel="Deactivate doctor"
        cancelLabel="Keep active"
        onConfirm={async () => {
          await apiFetch(`/api/v1/doctors/${doctor.id}`, { method: "DELETE", json: { strategy: "cancel" } });
          toast.success(`${doctor.name} deactivated`, { description: n ? `${formatCount(n)} ${n === 1 ? "appointment" : "appointments"} cancelled.` : undefined });
          router.refresh();
        }}
      />
    );
  }
  return (
    <ConfirmDialog
      icon={UserCheck}
      trigger={
        <Button variant="outline" size="lg" className="justify-start">
          <UserCheck aria-hidden className="text-status-avail-fg" />
          Reactivate doctor
        </Button>
      }
      title={`Reactivate ${doctor.name}?`}
      description="They can sign in again with their existing password. Check their schedule so patients can book them."
      confirmLabel="Reactivate doctor"
      cancelLabel="Keep inactive"
      onConfirm={async () => {
        await apiFetch(`/api/v1/doctors/${doctor.id}/active`, { method: "PATCH", json: { isActive: true } });
        toast.success(`${doctor.name} reactivated`);
        router.refresh();
      }}
    />
  );
}
