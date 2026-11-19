"use client";

import { useCallback, useEffect, useState } from "react";
import { CircleAlert, ExternalLink, RefreshCw, Wallet } from "lucide-react";
import { cn } from "cn";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatCount, formatDateTime, formatMoneyIn } from "@/lib/format";

// SMSlenz credit balance on the Integrations tab (S8): a live read of the account status (main
// balance, credit allocated to sender IDs, plan) each time the tab opens or Refresh is pressed.
// GET /settings/system/sms-balance. SMSlenz charges in rupees, per message page.

type Status = {
  enabled: boolean;
  status: string | null;
  balance: number | null;
  allocatedTotal: number | null;
  plan: string | null;
  totalContacts: number | null;
  totalSenderIds: number | null;
  senders: { senderId: string; allocated: number | null; active: boolean }[];
  senderId: string | null;
  chargedFrom: "allocation" | "main";
  available: number | null;
  checkedAt: string;
};

/** Below this many rupees of credit, warn that messages may soon stop. */
const LOW_BALANCE = 100;

export function SmsBalance({ unsaved }: { unsaved: boolean }) {
  const [data, setData] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await apiFetch<{ data: Status }>("/api/v1/settings/system/sms-balance");
      setData(r.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't reach SMSlenz. Try again in a moment.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    return () => clearTimeout(first);
  }, [load]);

  const money = (n: number | null) => (n === null ? "-" : formatMoneyIn(n, "LKR"));
  const low = data?.available !== null && data?.available !== undefined && data.available < LOW_BALANCE;

  return (
    <section aria-labelledby="sms-balance-title" className="rounded-2xl border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id="sms-balance-title" className="flex items-center gap-2 text-base font-semibold">
            <Wallet className="size-5 text-brand" aria-hidden />
            SMS credit balance
          </h3>
          <p className="mt-0.5 max-w-[65ch] text-sm text-muted-foreground">
            Live from your SMSlenz account{unsaved ? ". Save your changes first if you changed the user ID or API key" : ""}.
          </p>
        </div>
        <Button variant="outline" onClick={() => void load()} disabled={loading} aria-label="Refresh the SMS balance">
          {loading ? <Loader size="sm" label="Checking balance" /> : <RefreshCw aria-hidden />}
          Refresh
        </Button>
      </div>

      <div aria-live="polite" className="mt-4">
        {error ? (
          <Alert variant="error">
            <CircleAlert aria-hidden />
            <AlertTitle>We couldn&apos;t get the balance</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : !data ? (
          <div className="h-24 animate-pulse rounded-xl bg-muted" aria-hidden />
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
              <div>
                <p className="text-sm text-muted-foreground">{data.chargedFrom === "allocation" ? `Credit for ${data.senderId}` : "Main balance"}</p>
                <p className={cn("text-3xl font-bold tracking-[-0.02em] tabular", low && "text-status-pend-fg")}>{money(data.available)}</p>
              </div>
              <div className="flex flex-wrap gap-2 pb-1">
                <StatusBadge status={data.status === "active" ? "confirmed" : "pending"}>{data.status === "active" ? "Account active" : `Account ${data.status ?? "unknown"}`}</StatusBadge>
                <StatusBadge status={data.enabled ? "confirmed" : "cancelled"}>{data.enabled ? "Sending is on" : "Sending is off"}</StatusBadge>
              </div>
            </div>

            {low && (
              <Alert variant="warning">
                <CircleAlert aria-hidden />
                <AlertTitle>Credit is running low</AlertTitle>
                <AlertDescription>
                  When it runs out, sign-in codes and reminders by SMS stop.{" "}
                  <a href="https://smslenz.lk/account" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium">
                    Top up on SMSlenz
                    <ExternalLink className="size-3.5" aria-hidden />
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </AlertDescription>
              </Alert>
            )}

            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              {(
                [
                  ["Main balance", money(data.balance)],
                  ["Allocated to sender IDs", money(data.allocatedTotal)],
                  ["Sender ID in use", data.senderId ? <span key="s" className="font-mono">{data.senderId}</span> : "Not set"],
                  ["Charged from", data.chargedFrom === "allocation" ? "That sender's allocation" : "Main balance"],
                  ["Plan", data.plan ?? "-"],
                  ["Sender IDs / contacts", `${data.totalSenderIds === null ? "-" : formatCount(data.totalSenderIds)} / ${data.totalContacts === null ? "-" : formatCount(data.totalContacts)}`],
                ] as [string, React.ReactNode][]
              ).map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3 border-b py-1.5">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="text-right font-medium tabular">{value}</dd>
                </div>
              ))}
            </dl>

            {data.senders.length > 0 && (
              <div>
                <p className="text-sm font-medium">Sender ID allocations</p>
                <ul className="mt-1 divide-y rounded-xl border text-sm">
                  {data.senders.map((s) => (
                    <li key={s.senderId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                      <span className="font-mono">{s.senderId}</span>
                      <span className="flex items-center gap-2">
                        <span className="tabular">{money(s.allocated)}</span>
                        <StatusBadge status={s.active ? "confirmed" : "booked"}>{s.active ? "In use" : "Not active"}</StatusBadge>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="text-xs text-muted-foreground tabular">Checked {formatDateTime(data.checkedAt)}</p>
          </div>
        )}
      </div>
    </section>
  );
}
