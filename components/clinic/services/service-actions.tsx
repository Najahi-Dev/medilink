"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, CircleOff, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { FormMessage } from "@/components/auth/form-message";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader } from "@/components/ui/loader";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatCount } from "@/lib/format";
import { ServiceForm } from "./service-form";
import type { ClinicService, ServiceDoctor } from "./types";

// Add service button, and the per-row Edit / Deactivate / Reactivate actions (C7).

export function AddServiceButton({ doctors, currency }: { doctors: ServiceDoctor[]; currency: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus aria-hidden />
        Add service
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent title="Add a service" description="Patients choose from these when they book.">
          {open && <ServiceForm doctors={doctors} currency={currency} onDone={() => setOpen(false)} />}
        </SheetContent>
      </Sheet>
    </>
  );
}

type Impact = { upcomingAppointments: number; doctorsWithOnlyThisService: string[] };

export function ServiceRowActions({ service, doctors, currency }: { service: ClinicService; doctors: ServiceDoctor[]; currency: string }) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [impact, setImpact] = useState<Impact | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const deactivating = service.isActive;

  const change = async () => {
    setPending(true);
    setError(null);
    try {
      await apiFetch(`/api/v1/clinic/services/${service.id}/active`, {
        method: "PATCH",
        json: { isActive: !deactivating, ...(impact && { confirm: true }) },
      });
      toast.success(deactivating ? `${service.name} deactivated` : `${service.name} is bookable again`);
      setStatusOpen(false);
      setImpact(null);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && err.data?.data) setImpact(err.data.data as Impact);
      else setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="flex flex-wrap justify-end gap-1 xl:flex-nowrap">
      <Button variant="ghost" size="sm" className="h-12 pointer-fine:h-9" onClick={() => setEditOpen(true)} aria-label={`Edit ${service.name}`}>
        <Pencil aria-hidden />
        Edit
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className="h-12 pointer-fine:h-9"
        onClick={() => {
          setImpact(null);
          setError(null);
          setStatusOpen(true);
        }}
        aria-label={`${deactivating ? "Deactivate" : "Reactivate"} ${service.name}`}
      >
        {deactivating ? <CircleOff aria-hidden className="text-destructive" /> : <CircleCheck aria-hidden className="text-status-avail-fg" />}
        {deactivating ? "Deactivate" : "Reactivate"}
      </Button>

      <Sheet open={editOpen} onOpenChange={setEditOpen}>
        <SheetContent title={`Edit ${service.name}`}>
          {editOpen && <ServiceForm service={service} doctors={doctors} currency={currency} onDone={() => setEditOpen(false)} />}
        </SheetContent>
      </Sheet>

      <Dialog open={statusOpen} onOpenChange={(next) => !pending && setStatusOpen(next)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{deactivating ? `Deactivate ${service.name}?` : `Reactivate ${service.name}?`}</DialogTitle>
            <DialogDescription>
              {deactivating
                ? "Patients won't be able to book it any more. Nothing is deleted and you can reactivate it later."
                : "Patients can book it again with the doctors who offer it."}
            </DialogDescription>
          </DialogHeader>
          {impact && (
            <ul className="list-disc space-y-1 rounded-xl border border-dashed border-status-pend-border bg-status-pend-bg py-3 pr-3 pl-8 text-sm text-status-pend-fg">
              {impact.upcomingAppointments > 0 && (
                <li>
                  {formatCount(impact.upcomingAppointments)} upcoming {impact.upcomingAppointments === 1 ? "booking stays" : "bookings stay"} as they are. The patients still come in.
                </li>
              )}
              {impact.doctorsWithOnlyThisService.length > 0 && (
                <li>
                  {impact.doctorsWithOnlyThisService.join(", ")} {impact.doctorsWithOnlyThisService.length === 1 ? "offers" : "offer"} only this service, so they can&apos;t be booked until you give them another one.
                </li>
              )}
            </ul>
          )}
          <FormMessage id={`service-status-${service.id}`} error={error} />
          <DialogFooter>
            <Button variant="outline" size="lg" onClick={() => setStatusOpen(false)} disabled={pending}>
              {deactivating ? "Keep it active" : "Keep it inactive"}
            </Button>
            <Button variant={deactivating ? "destructive" : "default"} size="lg" onClick={change} disabled={pending}>
              {pending && <Loader size="sm" label="Saving" className="text-current" />}
              {deactivating ? (impact ? "Deactivate anyway" : "Deactivate service") : "Reactivate service"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
