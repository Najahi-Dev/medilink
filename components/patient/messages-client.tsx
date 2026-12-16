"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ArrowLeft, MessageSquarePlus, MessagesSquare } from "lucide-react";
import { cn } from "cn";
import { EmptyState, PageHeader } from "@/components/page-parts";
import { buttonVariants } from "@/components/ui/button";
import { apiFetch } from "@/lib/api/client";
import { formatCount, formatDateTime } from "@/lib/format";
import { usePoll } from "@/lib/use-poll";
import { NewMessage } from "./new-message";
import { PatientThread } from "./patient-thread";
import type { ClinicOption, ConversationRow } from "./types";

// Live patient messages workspace: auto-refreshes the conversation list and unread badges via AJAX
// every few seconds while visible, in sync with the open PatientThread.

const PATH = "/patient/messages";
const POLL_MS = 5000;

export function PatientMessagesClient({
  initialItems,
  clinics,
  selectedId,
  composing,
  initialClinic,
  appointmentId,
}: {
  initialItems: ConversationRow[];
  clinics: ClinicOption[];
  selectedId: string | null;
  composing: boolean;
  initialClinic: string | null;
  appointmentId: string | null;
}) {
  const [live, setLive] = useState<{ source: ConversationRow[]; data: ConversationRow[] } | null>(null);
  const items = live?.source === initialItems ? live.data : initialItems;

  const refreshList = useCallback(async () => {
    try {
      const r = await apiFetch<{ data: { items: ConversationRow[] } }>("/api/v1/patient/conversations");
      setLive((prev) => {
        const current = prev?.source === initialItems ? prev.data : initialItems;
        return JSON.stringify(current) === JSON.stringify(r.data.items) ? prev : { source: initialItems, data: r.data.items };
      });
    } catch {
      // Quietly retry on the next poll without disrupting the patient.
    }
  }, [initialItems]);

  usePoll(refreshList, POLL_MS);

  const selected = composing ? null : (items.find((c) => c.id === selectedId) ?? null);
  const unread = items.reduce((n, c) => n + c.unread, 0);
  const showDetail = composing || selected;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Messages"
        description={unread ? `${formatCount(unread)} unread ${unread === 1 ? "message" : "messages"}.` : "Chat with the clinics you've booked at."}
        actions={
          !composing && (
            <Link href={`${PATH}?new=`} className={cn(buttonVariants(), "w-full sm:w-auto")}>
              <MessageSquarePlus aria-hidden />
              New message
            </Link>
          )
        }
      />
      <div className="grid items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <section aria-label="Conversations" className={cn("min-w-0", showDetail && "max-lg:hidden")}>
          {items.length ? (
            <ul className="divide-y rounded-2xl border bg-card">
              {items.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`${PATH}?c=${c.id}`}
                    aria-current={c.id === selected?.id ? "true" : undefined}
                    className={cn("flex min-h-16 gap-3 px-4 py-3 outline-none hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring", c.id === selected?.id && "bg-brand-soft")}
                  >
                    <MessagesSquare className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={cn("min-w-0 truncate", c.unread ? "font-bold" : "font-medium")}>{c.subject || c.clinic?.name || "Clinic"}</span>
                        {c.lastMessage && <span className="shrink-0 text-xs text-muted-foreground tabular">{formatDateTime(c.lastMessage.at).split(" · ")[0]}</span>}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">{c.clinic?.name}</span>
                      <span className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate text-sm text-muted-foreground">
                          {c.lastMessage ? `${c.lastMessage.fromMe ? "You: " : ""}${c.lastMessage.body}` : "No messages yet"}
                          {c.status === "closed" && " · Closed"}
                        </span>
                        {c.unread > 0 && (
                          <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground tabular">
                            {formatCount(c.unread)}
                            <span className="sr-only"> unread</span>
                          </span>
                        )}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={MessagesSquare} title="No messages yet. Ask a clinic anything about your visits." />
          )}
        </section>

        <div className={cn("min-w-0", !showDetail && "max-lg:hidden")}>
          {showDetail && (
            <Link href={PATH} className="mb-3 inline-flex h-12 items-center gap-1.5 rounded-lg text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring lg:hidden">
              <ArrowLeft className="size-4" aria-hidden />
              All messages
            </Link>
          )}
          {composing ? (
            <section aria-labelledby="new-msg" className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
              <h2 id="new-msg" className="text-lg font-semibold tracking-[-0.01em]">
                New message
              </h2>
              <NewMessage clinics={clinics} initialClinic={initialClinic} appointmentId={appointmentId} />
            </section>
          ) : selected ? (
            <PatientThread
              key={selected.id}
              id={selected.id}
              title={selected.subject || "Message"}
              clinic={selected.clinic?.name ?? "Clinic"}
              closed={selected.status === "closed"}
              onActivity={refreshList}
            />
          ) : (
            <div className="hidden min-h-[28rem] items-center justify-center rounded-2xl border border-dashed bg-card p-6 text-center text-muted-foreground lg:flex">Choose a conversation, or start a new message.</div>
          )}
        </div>
      </div>
    </div>
  );
}
