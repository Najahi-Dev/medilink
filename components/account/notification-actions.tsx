"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";

// Mark one notification, or all of them, as read; then refresh the page (and the bell's count).

function useMarkRead() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const run = async (path: string, done: string) => {
    setPending(true);
    try {
      await apiFetch(path, { method: "PATCH" });
      toast.success(done);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "We couldn't update your notifications. Please try again.");
    } finally {
      setPending(false);
    }
  };
  return { pending, run };
}

export function MarkAllReadButton({ disabled }: { disabled?: boolean }) {
  const { pending, run } = useMarkRead();
  return (
    <Button variant="outline" disabled={disabled || pending} onClick={() => run("/api/v1/notifications/read-all", "All notifications marked as read")}>
      {pending ? <Loader size="sm" label="Updating" /> : <CheckCheck aria-hidden />}
      Mark all as read
    </Button>
  );
}

export function MarkReadButton({ id, title }: { id: string; title: string }) {
  const { pending, run } = useMarkRead();
  return (
    <Button
      variant="ghost"
      size="sm"
      className="h-12 shrink-0 pointer-fine:h-9"
      disabled={pending}
      aria-label={`Mark "${title}" as read`}
      onClick={() => run(`/api/v1/notifications/${id}/read`, "Marked as read")}
    >
      {pending ? <Loader size="sm" label="Updating" /> : <CheckCheck aria-hidden />}
      Mark as read
    </Button>
  );
}
