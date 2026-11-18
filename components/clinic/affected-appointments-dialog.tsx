"use client";

import { useState } from "react";
import { CalendarX2 } from "lucide-react";
import { FormMessage } from "@/components/auth/form-message";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader } from "@/components/ui/loader";
import { formatCount, formatDateTime } from "@/lib/format";
import type { Affected, Strategy } from "./types";

// Shown when new hours or a closure would leave booked appointments outside opening time. The
// admin chooses: keep them (the clinic still sees those patients) or cancel them (patients are
// told). Nothing has been saved yet when this opens.

export function AffectedAppointmentsDialog({
  open,
  onOpenChange,
  affected,
  title,
  onChoose,
  description,
  keepLabel,
  keepNote,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  affected: Affected | null;
  title: string;
  onChoose: (strategy: Strategy) => Promise<void>;
  /** Replaces the default "would be outside opening hours" sentence. */
  description?: string;
  /** Replaces "Save and keep them". */
  keepLabel?: string;
  /** Replaces "Kept appointments stay booked." */
  keepNote?: string;
}) {
  const [pending, setPending] = useState<Strategy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const count = affected?.affectedCount ?? 0;
  const noun = count === 1 ? "appointment" : "appointments";

  const choose = async (strategy: Strategy) => {
    setPending(strategy);
    setError(null);
    try {
      await onChoose(strategy);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't save this. Please try again.");
    } finally {
      setPending(null);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setError(null);
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {description ?? `${formatCount(count)} booked ${noun} would be outside opening hours.`} Nothing is saved until you choose what happens to {count === 1 ? "it" : "them"}.
          </DialogDescription>
        </DialogHeader>

        <ul className="max-h-64 divide-y overflow-y-auto rounded-xl border">
          {affected?.affected.map((a) => (
            <li key={a.id} className="flex items-start gap-3 p-3">
              <CalendarX2 className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
              <span className="min-w-0">
                <span className="block font-medium tabular">{formatDateTime(a.startsAt)}</span>
                <span className="block text-sm break-words text-muted-foreground">
                  {a.patient?.name ?? "Patient"}
                  {a.doctor ? ` with ${a.doctor.name}` : ""}
                </span>
              </span>
            </li>
          ))}
        </ul>
        {affected && affected.affectedCount > affected.affected.length && (
          <p className="text-sm text-muted-foreground">And {formatCount(affected.affectedCount - affected.affected.length)} more.</p>
        )}

        <p className="text-sm text-muted-foreground">Cancelling tells each patient by notification, email or SMS. {keepNote ?? "Kept appointments stay booked."}</p>
        <FormMessage id="affected-message" error={error} />

        <DialogFooter>
          <Button variant="outline" size="lg" onClick={() => onOpenChange(false)} disabled={pending !== null}>
            Go back
          </Button>
          <Button variant="outline" size="lg" onClick={() => choose("keep")} disabled={pending !== null}>
            {pending === "keep" && <Loader size="sm" label="Saving" className="text-current" />}
            {keepLabel ?? `Save and keep ${count === 1 ? "it" : "them"}`}
          </Button>
          <Button variant="destructive" size="lg" onClick={() => choose("cancel")} disabled={pending !== null}>
            {pending === "cancel" && <Loader size="sm" label="Cancelling" className="text-current" />}
            Save and cancel {count === 1 ? "it" : "them"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
