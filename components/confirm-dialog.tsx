"use client";

import { useState } from "react";
import { CircleAlert, type LucideIcon } from "lucide-react";
import { cn } from "cn";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Loader } from "@/components/ui/loader";

/**
 * The standard "are you sure?" pattern (rules §9: confirm destructive actions).
 * Name the buttons by outcome — "Cancel appointment" / "Keep appointment" — never "OK"/"Cancel".
 * `onConfirm` may be async: the dialog shows a loader and stays open until it resolves,
 * and stays open with the error left to the caller (e.g. a toast) if it throws.
 */
export function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel,
  cancelLabel = "Go back",
  tone = "default",
  icon: Icon = CircleAlert,
  onConfirm,
  children,
}: {
  /** The element that opens the dialog, e.g. <Button variant="destructive">…</Button>. */
  trigger: React.ReactElement;
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "default" | "destructive";
  icon?: LucideIcon;
  onConfirm: () => void | Promise<void>;
  /** Optional extra content, e.g. a summary of what will change. */
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  async function confirm() {
    setPending(true);
    try {
      await onConfirm();
      setOpen(false);
    } finally {
      setPending(false);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <AlertDialogTrigger render={trigger} />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia
            className={cn(tone === "destructive" && "bg-status-canc-bg text-status-canc-fg")}
          >
            <Icon aria-hidden />
          </AlertDialogMedia>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            variant={tone === "destructive" ? "destructive" : "default"}
            onClick={confirm}
            disabled={pending}
            aria-busy={pending || undefined}
            className="disabled:opacity-100"
          >
            {pending && <Loader size="sm" label="Working" className="text-current" />}
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
