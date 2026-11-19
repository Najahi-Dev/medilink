"use client";

import { Building2, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetClose, SheetContent, SheetTrigger } from "@/components/ui/sheet";

// Interactive SA-0 admin building blocks for /preview/components.

export function SheetDemo() {
  return (
    <Sheet>
      <SheetTrigger render={<Button variant="outline" size="lg" />}>
        <Pencil aria-hidden />
        Edit clinic
      </SheetTrigger>
      <SheetContent
        title="Edit clinic"
        description="Side panel on desktop, bottom sheet on phones."
        footer={
          <>
            <SheetClose render={<Button variant="outline" size="lg" />}>Cancel</SheetClose>
            <SheetClose render={<Button size="lg" />} onClick={() => toast.success("Clinic saved")}>
              Save changes
            </SheetClose>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="sheet-name">Clinic name</Label>
            <Input id="sheet-name" defaultValue="Central Clinic" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sheet-code">Branch code</Label>
            <Input id="sheet-code" defaultValue="CEN" className="font-mono" />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function TypeToConfirmDemo() {
  return (
    <ConfirmDialog
      tone="destructive"
      icon={Building2}
      trigger={
        <Button variant="destructive" size="lg">
          <Trash2 aria-hidden />
          Deactivate clinic
        </Button>
      }
      title="Deactivate Central Clinic?"
      description="12 staff accounts and 48 future appointments are affected. Patients will be notified."
      confirmLabel="Deactivate clinic"
      cancelLabel="Keep clinic active"
      requireText="Central Clinic"
      onConfirm={() => {
        toast.success("Clinic deactivated (demo)");
      }}
    />
  );
}
