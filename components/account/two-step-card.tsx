"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, RefreshCw, ShieldCheck, TriangleAlert } from "lucide-react";
import { BackupCodesList } from "@/components/auth/backup-codes";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiFetch } from "@/lib/api/client";

// Two-step sign-in status and backup codes (S9). Regenerating replaces every old code.
export function TwoStepCard({ enabled, backupCodesRemaining }: { enabled: boolean; backupCodesRemaining: number }) {
  const router = useRouter();
  const [codes, setCodes] = useState<string[] | null>(null);
  const low = backupCodesRemaining <= 3;

  const regenerate = async () => {
    const result = await apiFetch<{ data: { backupCodes: string[] } }>("/api/v1/auth/super-admin/mfa/backup-codes", { method: "POST" });
    setCodes(result.data.backupCodes);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <ShieldCheck className="size-6 text-brand" aria-hidden />
        <p className="font-medium">Authenticator app</p>
        {enabled ? <StatusBadge status="confirmed">On</StatusBadge> : <StatusBadge status="pending">Not set up</StatusBadge>}
      </div>
      <p className="max-w-[65ch] text-sm text-muted-foreground">
        Every sign-in asks for a 6-digit code from your authenticator app. If you lose your phone, use a backup code instead.
      </p>

      <div className="flex flex-col gap-3 rounded-xl border bg-surface-subtle p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <KeyRound className="size-5 shrink-0 text-brand" aria-hidden />
          <p>
            <span className="tabular font-semibold">{backupCodesRemaining}</span> backup code{backupCodesRemaining === 1 ? "" : "s"} left
          </p>
        </div>
        <ConfirmDialog
          icon={RefreshCw}
          trigger={
            <Button variant="outline" className="w-full sm:w-auto">
              <RefreshCw aria-hidden />
              Generate new codes
            </Button>
          }
          title="Generate new backup codes?"
          description="Your current backup codes will stop working. Make sure you can save the new ones now."
          confirmLabel="Generate new codes"
          cancelLabel="Keep current codes"
          onConfirm={regenerate}
        />
      </div>

      {low && enabled && (
        <Alert variant="warning">
          <TriangleAlert aria-hidden />
          <AlertTitle>You&apos;re running low on backup codes</AlertTitle>
          <AlertDescription>Generate a new set so you can still sign in if you lose your phone.</AlertDescription>
        </Alert>
      )}

      <Dialog
        open={codes !== null}
        onOpenChange={(open) => {
          if (!open) {
            setCodes(null);
            router.refresh();
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save your new backup codes</DialogTitle>
            <DialogDescription>Each code signs you in once. They won&apos;t be shown again, and your old codes no longer work.</DialogDescription>
          </DialogHeader>
          {codes && <BackupCodesList codes={codes} />}
          <DialogFooter>
            <Button
              size="lg"
              onClick={() => {
                setCodes(null);
                router.refresh();
              }}
            >
              I&apos;ve saved them
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
