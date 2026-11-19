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
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError } from "@/lib/api/client";

/**
 * The standard "are you sure?" pattern (rules §9: confirm destructive actions).
 * Name the buttons by outcome — "Cancel appointment" / "Keep appointment" — never "OK"/"Cancel".
 * `onConfirm` may be async: the dialog shows a loader and closes when it resolves. If it
 * throws, the dialog stays open and shows the error inline so the user can retry.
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
  requireText,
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
  /**
   * For high-impact actions (deactivate a clinic): the user must type this text exactly before the
   * confirm button works (screen S3).
   */
  requireText?: string;
  /** Optional extra content, e.g. a summary of what will change. */
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const confirmed = !requireText || typed.trim() === requireText;

  async function confirm() {
    if (!confirmed) return;
    setPending(true);
    setError(null);
    try {
      await onConfirm();
      setOpen(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "That didn't work. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        if (!next) {
          setError(null);
          setTyped("");
        }
      }}
    >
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
        {requireText && (
          <div className="space-y-2">
            <Label htmlFor="confirm-dialog-text">
              Type <span className="font-mono font-semibold break-all">{requireText}</span> to confirm
            </Label>
            <Input
              id="confirm-dialog-text"
              value={typed}
              onChange={(e) => setTyped(e.currentTarget.value)}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              disabled={pending}
            />
          </div>
        )}
        <div aria-live="polite">
          {error && (
            <Alert variant="error">
              <CircleAlert aria-hidden />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            variant={tone === "destructive" ? "destructive" : "default"}
            onClick={confirm}
            disabled={pending || !confirmed}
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
