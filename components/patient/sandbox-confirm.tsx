"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";

// Development-only helper for PayHere Sandbox testing on localhost when PayHere's server cannot
// reach a local notify_url. Strictly rejected by the backend in production or live PayHere mode.

export function SandboxConfirmButton({ reference }: { reference: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    setPending(true);
    setError(null);
    try {
      await apiFetch("/api/v1/payments/payhere/sandbox-confirm", {
        method: "POST",
        json: { reference },
      });
      toast.success("Sandbox payment confirmed");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not confirm sandbox payment.");
      setPending(false);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-dashed border-status-pend-border bg-status-pend-bg/40 p-4 text-left">
      <p className="text-sm font-medium">Testing PayHere Sandbox on localhost?</p>
      <p className="text-sm text-muted-foreground">
        PayHere&apos;s webhook cannot reach <code className="font-mono text-xs">localhost</code> without a public tunnel. If you completed the sandbox card checkout, confirm it here to mark the appointment paid.
      </p>
      <Button type="button" variant="outline" onClick={confirm} disabled={pending} className="w-full sm:w-auto">
        {pending ? <Loader size="sm" label="Confirming" className="text-current" /> : <CheckCircle2 aria-hidden />}
        Confirm sandbox payment
      </Button>
      {error && (
        <p role="alert" className="text-sm text-status-canc-fg">
          {error}
        </p>
      )}
    </div>
  );
}
