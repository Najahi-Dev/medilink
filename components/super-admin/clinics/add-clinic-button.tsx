"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { ClinicForm } from "./clinic-form";

export function AddClinicButton() {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button size="lg" className="w-full sm:w-auto" />}>
        <Plus aria-hidden />
        Add clinic
      </SheetTrigger>
      <SheetContent title="Add clinic" description="New clinics are active straight away. Add a clinic admin next.">
        <ClinicForm onDone={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}
