"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api/client";

/** Sign out on the backend, then go to the sign-in page with a fresh router cache. */
export function useSignOut(signInPath = "/login") {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const signOut = async () => {
    setPending(true);
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } finally {
      // refresh() discards the client router cache, so no signed-in page can be shown again.
      router.replace(`${signInPath}?notice=signed-out`);
      router.refresh();
    }
  };
  return { signOut, pending };
}

export function SignOutButton({ className, signInPath = "/login" }: { className?: string; signInPath?: string }) {
  const { signOut, pending } = useSignOut(signInPath);
  return (
    <Button
      variant="ghost"
      onClick={signOut}
      disabled={pending}
      title="Sign out"
      data-rail-center
      className={cn("w-full justify-start gap-3 px-3 text-muted-foreground", className)}
    >
      <LogOut className="size-5" aria-hidden />
      <span data-rail-sr>{pending ? "Signing out…" : "Sign out"}</span>
    </Button>
  );
}
