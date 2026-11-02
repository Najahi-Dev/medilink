"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  CalendarClock,
  CalendarX2,
  CircleAlert,
  CircleCheck,
  Info,
  TriangleAlert,
  UserX,
  X,
} from "lucide-react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---------- Confirmation dialogs ----------

export function ConfirmDemos() {
  return (
    <div className="flex flex-wrap gap-2">
      <ConfirmDialog
        tone="destructive"
        icon={CalendarX2}
        trigger={<Button variant="destructive" size="lg">Cancel appointment</Button>}
        title="Cancel this appointment?"
        description="Dr. Elena Reyes · Thu, Nov 5 at 10:30 AM. The slot will be released to other patients."
        confirmLabel="Cancel appointment"
        cancelLabel="Keep appointment"
        onConfirm={async () => {
          await wait(900);
          toast.success("Appointment cancelled", { description: "We've sent you a confirmation by SMS." });
        }}
      />
      <ConfirmDialog
        icon={CalendarClock}
        trigger={<Button variant="outline" size="lg">Reschedule</Button>}
        title="Move to Tue, Nov 10 at 2:00 PM?"
        description="Your current time will be released. Dr. Reyes will be notified."
        confirmLabel="Confirm new time"
        onConfirm={() => {
          toast.success("Appointment rescheduled");
        }}
      />
      <ConfirmDialog
        tone="destructive"
        icon={UserX}
        trigger={<Button variant="ghost" size="lg">Mark no-show</Button>}
        title="Mark Tharindu Bandara as a no-show?"
        description="Only do this after the grace period. You can undo it from the appointment details."
        confirmLabel="Mark no-show"
        cancelLabel="Not yet"
        onConfirm={async () => {
          await wait(600);
          throw new Error("Simulated network failure");
        }}
      />
    </div>
  );
}

export function ConfirmFailureNote() {
  return (
    <p className="text-sm text-muted-foreground">
      “Mark no-show” simulates a failed request: the dialog stays open, shows the error and lets the user retry.
    </p>
  );
}

// ---------- Form dialog / bottom sheet ----------

export function FormDialogDemo() {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const reason = String(new FormData(e.currentTarget).get("reason") ?? "").trim();
    if (!reason) {
      setError("Add a short reason so reception knows why the time is blocked.");
      document.getElementById("pv-block-reason")?.focus();
      return;
    }
    setError(null);
    setOpen(false);
    toast.success("Time blocked", { description: `Reason: ${reason}` });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setError(null);
      }}
    >
      <DialogTrigger render={<Button size="lg" />}>Block time</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Block time</DialogTitle>
          <DialogDescription>Patients can&apos;t book during blocked time.</DialogDescription>
        </DialogHeader>
        <form id="pv-block-form" onSubmit={submit} noValidate className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="pv-block-from">From</Label>
              <Input id="pv-block-from" type="time" defaultValue="13:00" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pv-block-to">To</Label>
              <Input id="pv-block-to" type="time" defaultValue="14:00" />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="pv-block-reason">Reason</Label>
            <Input
              id="pv-block-reason"
              name="reason"
              autoComplete="off"
              aria-invalid={!!error || undefined}
              aria-describedby={error ? "pv-block-error" : undefined}
            />
            <div aria-live="polite">
              {error && (
                <p
                  id="pv-block-error"
                  className="flex items-start gap-2 rounded-lg bg-status-canc-bg px-3 py-2 text-sm text-status-canc-fg"
                >
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                  {error}
                </p>
              )}
            </div>
          </div>
        </form>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" size="lg" />}>Don&apos;t block</DialogClose>
          <Button type="submit" form="pv-block-form" size="lg">
            Block time
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Toasts ----------

export function ToastDemos() {
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={() => toast.success("Appointment confirmed", { description: "Reference APT-8492-X" })}>
        <CircleCheck aria-hidden />
        Success
      </Button>
      <Button variant="outline" onClick={() => toast.info("Dr. Reyes is running 10 minutes late")}>
        <Info aria-hidden />
        Info
      </Button>
      <Button
        variant="outline"
        onClick={() => toast.warning("Your session ends in 2 minutes", { description: "Save your notes to keep them." })}
      >
        <TriangleAlert aria-hidden />
        Warning
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          toast.error("We couldn't save your changes", { description: "Check your connection and try again." })
        }
      >
        <CircleAlert aria-hidden />
        Error
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          toast("Notification marked as read", {
            action: { label: "Undo", onClick: () => toast("Marked as unread") },
          })
        }
      >
        With undo
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          toast.promise(wait(1800), {
            loading: "Sending reminder…",
            success: "Reminder sent by SMS",
            error: "Couldn't send the reminder",
          })
        }
      >
        Loading → success
      </Button>
    </div>
  );
}

// ---------- Inline alerts ----------

export function AlertDemos() {
  const [dismissed, setDismissed] = useState(false);
  return (
    <div className="space-y-3">
      <Alert>
        <Info aria-hidden />
        <AlertTitle>Clinic hours change on public holidays</AlertTitle>
        <AlertDescription>Check the clinic page before you travel.</AlertDescription>
      </Alert>
      <Alert variant="info">
        <Info aria-hidden />
        <AlertTitle>Video visit</AlertTitle>
        <AlertDescription>We&apos;ll text you the link 15 minutes before your appointment.</AlertDescription>
      </Alert>
      <Alert variant="success" role="status">
        <CircleCheck aria-hidden />
        <AlertTitle>Profile saved</AlertTitle>
        <AlertDescription>Your contact preferences are up to date.</AlertDescription>
      </Alert>
      <Alert variant="warning">
        <TriangleAlert aria-hidden />
        <AlertTitle>This time has 2 bookings</AlertTitle>
        <AlertDescription>Blocking it will notify the affected patients and ask them to rebook.</AlertDescription>
      </Alert>
      <Alert variant="error">
        <CircleAlert aria-hidden />
        <AlertTitle>Payment didn&apos;t go through</AlertTitle>
        <AlertDescription>Your appointment is held for 15 minutes. Try another card or pay at the clinic.</AlertDescription>
      </Alert>
      {!dismissed ? (
        <Alert variant="info">
          <Info aria-hidden />
          <AlertTitle>Dismissible</AlertTitle>
          <AlertDescription>Use AlertAction for a close button.</AlertDescription>
          <AlertAction>
            <Button variant="ghost" size="icon" aria-label="Dismiss" onClick={() => setDismissed(true)}>
              <X className="size-5" aria-hidden />
            </Button>
          </AlertAction>
        </Alert>
      ) : (
        <Button variant="link" onClick={() => setDismissed(false)}>
          Show the dismissible alert again
        </Button>
      )}
    </div>
  );
}
