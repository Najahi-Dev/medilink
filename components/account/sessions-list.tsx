"use client";

import { useRouter } from "next/navigation";
import { LogOut, Monitor, Smartphone } from "lucide-react";
import { useSignOut } from "@/components/app-shell/sign-out-button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api/client";

// Active sessions (S9): every device signed in to this account, with "sign out" per device and
// "sign out of all devices".

export type SessionRow = {
  id: string;
  device: string;
  mobile: boolean;
  ip: string;
  lastActive: string;
  signedIn: string;
  current: boolean;
  remembered: boolean;
};

export function SessionsList({ sessions, signInPath }: { sessions: SessionRow[]; signInPath: string }) {
  const router = useRouter();
  const { signOut } = useSignOut(signInPath);

  const revoke = async (id: string) => {
    await apiFetch(`/api/v1/auth/sessions/${id}/revoke`, { method: "POST" });
    router.refresh();
  };

  const signOutEverywhere = async () => {
    await apiFetch("/api/auth/logout-all", { method: "POST" });
    router.replace(`${signInPath}?notice=signed-out`);
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <ul className="divide-y rounded-xl border">
        {sessions.map((session) => {
          const Icon = session.mobile ? Smartphone : Monitor;
          return (
            <li key={session.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 gap-3">
                <Icon className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    {session.device}
                    {session.current && (
                      <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold tracking-[0.02em] text-primary">This device</span>
                    )}
                  </p>
                  <p className="tabular text-sm text-muted-foreground">
                    IP {session.ip} · Last active {session.lastActive}
                  </p>
                  <p className="tabular text-sm text-muted-foreground">
                    Signed in {session.signedIn}
                    {session.remembered ? " · Kept signed in" : ""}
                  </p>
                </div>
              </div>
              {session.current ? (
                <Button variant="ghost" className="w-full sm:w-auto" onClick={signOut}>
                  <LogOut aria-hidden />
                  Sign out
                </Button>
              ) : (
                <ConfirmDialog
                  icon={LogOut}
                  trigger={
                    <Button variant="outline" className="w-full sm:w-auto">
                      <LogOut aria-hidden />
                      Sign out
                    </Button>
                  }
                  title="Sign out this device?"
                  description={`${session.device} (IP ${session.ip}) will need to sign in again.`}
                  confirmLabel="Sign out device"
                  cancelLabel="Keep it signed in"
                  onConfirm={() => revoke(session.id)}
                />
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex justify-end">
        <ConfirmDialog
          tone="destructive"
          icon={LogOut}
          trigger={
            <Button variant="destructive" className="w-full sm:w-auto">
              <LogOut aria-hidden />
              Sign out of all devices
            </Button>
          }
          title="Sign out of all devices?"
          description="Every device, including this one, will be signed out. You'll need your password and authenticator code to sign in again."
          confirmLabel="Sign out everywhere"
          cancelLabel="Stay signed in"
          onConfirm={signOutEverywhere}
        />
      </div>
    </div>
  );
}
