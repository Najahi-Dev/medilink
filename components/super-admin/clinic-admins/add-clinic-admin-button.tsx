"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { ClinicAdminForm } from "./clinic-admin-form";
import type { ClinicRef } from "./types";

export function AddClinicAdminButton({ clinics }: { clinics: ClinicRef[] }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button size="lg" className="w-full sm:w-auto" />}>
        <UserPlus aria-hidden />
        Add clinic admin
      </SheetTrigger>
      <SheetContent title="Add clinic admin" description="They manage one clinic's doctors, staff, services and schedules.">
        {/* key resets the form each time the panel opens */}
        {open && <ClinicAdminForm key="new" clinics={clinics} onDone={() => setOpen(false)} />}
      </SheetContent>
    </Sheet>
  );
}
