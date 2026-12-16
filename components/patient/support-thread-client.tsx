"use client";

import { useCallback, useState } from "react";
import { Star } from "lucide-react";
import { cn } from "cn";
import { PageHeader } from "@/components/page-parts";
import { apiFetch } from "@/lib/api/client";
import { formatDateTime } from "@/lib/format";
import { usePoll } from "@/lib/use-poll";
import { RequestStatus } from "./request-status";
import { RateAnswer, RequestReply } from "./support-forms";
import { REQUEST_TYPE, type TicketDetail } from "./types";

// Live patient support request / complaint thread: polls GET /patient/tickets/:id via AJAX so
// clinic replies and status changes appear automatically without losing any reply draft.

const POLL_MS = 5000;

export function SupportThreadClient({ initial }: { initial: TicketDetail }) {
  const [live, setLive] = useState<{ source: TicketDetail; data: TicketDetail } | null>(null);
  const ticket = live?.source === initial ? live.data : initial;

  const refresh = useCallback(async () => {
    try {
      const r = await apiFetch<{ data: TicketDetail }>(`/api/v1/patient/tickets/${initial.id}`);
      setLive((prev) => {
        const current = prev?.source === initial ? prev.data : initial;
        return JSON.stringify(current) === JSON.stringify(r.data) ? prev : { source: initial, data: r.data };
      });
    } catch {
      // Quietly retry on the next poll.
    }
  }, [initial]);

  usePoll(refresh, POLL_MS);

  const finished = ["resolved", "closed"].includes(ticket.status);

  return (
    <>
      <PageHeader
        title={ticket.subject}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <RequestStatus status={ticket.status} />
            <span>
              {REQUEST_TYPE[ticket.type]}
              {ticket.clinic ? ` to ${ticket.clinic.name}` : " to MediLink"}
            </span>
            {ticket.reference && <span className="font-mono text-sm">{ticket.reference}</span>}
          </span>
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <ol className="min-w-0 space-y-3" aria-label="Messages" aria-live="polite">
          <li className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-brand-soft px-4 py-3">
            <p className="text-xs font-semibold text-muted-foreground">
              You · <span className="tabular">{formatDateTime(ticket.createdAt)}</span>
            </p>
            <p className="mt-0.5 whitespace-pre-line break-words">{ticket.description}</p>
          </li>
          {ticket.messages.map((m) => (
            <li key={m.id} className={cn("max-w-[85%] rounded-2xl px-4 py-3", m.fromMe ? "ml-auto rounded-tr-sm bg-brand-soft" : "rounded-tl-sm border bg-card")}>
              <p className="text-xs font-semibold text-muted-foreground">
                {m.author} · <span className="tabular">{formatDateTime(m.at)}</span>
              </p>
              <p className="mt-0.5 whitespace-pre-line break-words">{m.body}</p>
            </li>
          ))}
          {!ticket.messages.some((m) => !m.fromMe) && <li className="text-sm text-muted-foreground">We&apos;ve received your request. You&apos;ll get a notification when someone replies.</li>}
        </ol>
        <aside className="space-y-4">
          {ticket.status !== "closed" && (
            <section className="rounded-2xl border bg-card p-4 sm:p-6">
              <RequestReply id={ticket.id} onUpdated={() => void refresh()} />
              {finished && <p className="mt-2 text-sm text-muted-foreground">This request is resolved. Replying lets the team know you still need help.</p>}
            </section>
          )}
          {ticket.status === "closed" && <p className="rounded-2xl border bg-card p-4 text-sm text-muted-foreground">This request is closed. Send a new request if you need anything else.</p>}
          {finished && (
            <section aria-labelledby="rate" className="space-y-3 rounded-2xl border bg-card p-4 sm:p-6">
              <h2 id="rate" className="flex items-center gap-2 font-semibold">
                <Star className="size-5 text-brand" aria-hidden />
                Rate the answer
              </h2>
              {ticket.feedback ? (
                <p className="text-sm">
                  You rated it <span className="font-semibold tabular">{ticket.feedback.rating} out of 5</span>. Thank you.
                </p>
              ) : (
                <RateAnswer id={ticket.id} onUpdated={() => void refresh()} />
              )}
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
