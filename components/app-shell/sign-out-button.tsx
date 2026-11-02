"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api/client";

export function SignOutButton({ className }: { className?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } finally {
      // refresh() discards the client router cache, so no signed-in page can be shown again.
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <Button
      variant="ghost"
      onClick={signOut}
      disabled={pending}
      className={cn("w-full justify-start gap-3 px-3 text-muted-foreground", className)}
    >
      <LogOut className="size-5" aria-hidden />
      {pending ? "Signing out…" : "Sign out"}
    </Button>
  );
}
