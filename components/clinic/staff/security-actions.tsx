"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, LogOut } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { TemporaryPassword } from "@/components/super-admin/clinic-admins/temporary-password";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiFetch } from "@/lib/api/client";

// Reset password and Sign out everywhere for a doctor or reception account at this clinic (CA-3, CA-4).
// POST /clinic/staff/:userId/reset-password and /sign-out. Both end every session.

export function StaffSecurityActions({ userId, name, compact = false }: { userId: string; name: string; compact?: boolean }) {
  const router = useRouter();
  const [reset, setReset] = useState<{ email: string; temporaryPassword?: string } | null>(null);
  const size = compact ? "sm" : "lg";
  const cls = compact ? "h-12 pointer-fine:h-9" : "justify-start";

  return (
    <>
      <ConfirmDialog
        icon={KeyRound}
        trigger={
          <Button variant={compact ? "ghost" : "outline"} size={size} className={cls} aria-label={compact ? `Reset ${name}'s password` : undefined}>
            <KeyRound aria-hidden className="text-status-pend-fg" />
            Reset password
          </Button>
        }
        title={`Reset ${name}'s password?`}
        description="They're signed out everywhere and get a new temporary password by email. They choose their own password at the next sign-in."
        confirmLabel="Reset password"
        cancelLabel="Keep current password"
        onConfirm={async () => {
          const result = await apiFetch<{ data: { email: string; temporaryPassword?: string } }>(`/api/v1/clinic/staff/${userId}/reset-password`, { method: "POST" });
          setReset(result.data);
          router.refresh();
        }}
      />
      <ConfirmDialog
        icon={LogOut}
        trigger={
          <Button variant={compact ? "ghost" : "outline"} size={size} className={cls} aria-label={compact ? `Sign ${name} out everywhere` : undefined}>
            <LogOut aria-hidden className="text-brand" />
            Sign out everywhere
          </Button>
        }
        title={`Sign ${name} out everywhere?`}
        description="Every device they're signed in on is signed out now. They can sign in again straight away with their usual password."
        confirmLabel="Sign out everywhere"
        cancelLabel="Keep them signed in"
        onConfirm={async () => {
          await apiFetch(`/api/v1/clinic/staff/${userId}/sign-out`, { method: "POST" });
          toast.success(`${name} is signed out everywhere`);
        }}
      />

      <Dialog open={reset !== null} onOpenChange={(open) => !open && setReset(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Password reset</DialogTitle>
          </DialogHeader>
          {reset && <TemporaryPassword email={reset.email} password={reset.temporaryPassword} />}
          <DialogFooter>
            <Button size="lg" onClick={() => setReset(null)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
