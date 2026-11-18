"use client";

import { useState } from "react";
import { MessageSquareText } from "lucide-react";
import { FieldError } from "@/components/forms/field-error";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";

// "Send a test SMS" on the Integrations tab (S8): uses the saved provider settings, so you can
// check SMSlenz credentials and the sender ID before patients depend on them.

type Result = { message: string; data: { provider: string; delivered: boolean; creditBalance: string | null } };

export function TestSms({ unsaved }: { unsaved: boolean }) {
  const [to, setTo] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);
    if (!to.trim()) {
      setError("Enter the mobile number to send the test to, e.g. 077 123 4567.");
      document.getElementById("test-sms-to")?.focus();
      return;
    }
    setSending(true);
    try {
      setResult(await apiFetch<Result>("/api/v1/settings/system/test-sms", { method: "POST", json: { to: to.trim() } }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't send the test. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <section aria-labelledby="test-sms-title" className="rounded-2xl border bg-card p-4 sm:p-6">
      <h3 id="test-sms-title" className="flex items-center gap-2 text-base font-semibold">
        <MessageSquareText className="size-5 text-brand" aria-hidden />
        Send a test SMS
      </h3>
      <p className="mt-0.5 max-w-[65ch] text-sm text-muted-foreground">
        Uses the saved SMS settings{unsaved ? ", so save your changes first" : ""}. SMSlenz charges for each message.
      </p>
      <form onSubmit={send} noValidate className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1 space-y-1.5 sm:max-w-xs">
          <Label htmlFor="test-sms-to">Mobile number</Label>
          <Input
            id="test-sms-to"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            placeholder="077 123 4567"
            value={to}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "test-sms-error" : undefined}
            onChange={(e) => setTo(e.currentTarget.value)}
            className="tabular"
          />
        </div>
        <Button type="submit" variant="outline" disabled={sending}>
          {sending && <Loader size="sm" label="Sending" />}
          Send test SMS
        </Button>
      </form>
      <FieldError id="test-sms-error" message={error} />
      <div aria-live="polite">
        {result && (
          <Alert variant={result.data.delivered ? "success" : "warning"} role="status" className="mt-3">
            <MessageSquareText aria-hidden />
            <AlertTitle>{result.data.delivered ? "Test SMS sent" : "Not sent"}</AlertTitle>
            <AlertDescription>
              {result.data.delivered
                ? `Check the phone for the message.${result.data.creditBalance ? ` SMSlenz credit left: ${result.data.creditBalance}.` : ""}`
                : "SMS isn't set up yet, so the message was only written to the server log. Add your SMSlenz user ID, API key and sender ID, then save."}
            </AlertDescription>
          </Alert>
        )}
      </div>
    </section>
  );
}
