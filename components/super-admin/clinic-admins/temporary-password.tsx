"use client";

import { Copy, MailCheck, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

/**
 * After creating an account or resetting a password: confirms the email went out and, in
 * development only (the backend never returns it in production), shows the temporary password.
 */
export function TemporaryPassword({ email, password }: { email: string; password?: string }) {
  const copy = async () => {
    if (!password) return;
    try {
      await navigator.clipboard.writeText(password);
      toast.success("Temporary password copied");
    } catch {
      toast.error("Couldn't copy. Select the password and copy it manually.");
    }
  };
  return (
    <div className="space-y-4">
      <Alert variant="success">
        <MailCheck aria-hidden />
        <AlertTitle>Temporary password sent</AlertTitle>
        <AlertDescription>
          We emailed a temporary password to <span className="font-medium break-all">{email}</span>. They must choose their own password the first time they sign in.
        </AlertDescription>
      </Alert>
      {password && (
        <Alert variant="warning">
          <TriangleAlert aria-hidden />
          <AlertTitle>Development only</AlertTitle>
          <AlertDescription>
            <p>Emails aren&apos;t sent in development, so here is the temporary password. Production never shows it.</p>
            <div className="mt-3 flex items-center gap-2">
              <code className="min-w-0 flex-1 rounded-lg bg-card px-3 py-2 font-mono text-sm break-all text-foreground">{password}</code>
              <Button type="button" variant="outline" size="icon" aria-label="Copy temporary password" onClick={copy}>
                <Copy aria-hidden />
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
