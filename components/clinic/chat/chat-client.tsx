"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarPlus, Megaphone, MessagesSquare, UserRound, Users } from "lucide-react";
import { cn } from "cn";
import { NewAnnouncementButton, NewChatButton } from "@/components/clinic/chat/chat-actions";
import { ChatThread } from "@/components/clinic/chat/chat-thread";
import type { ConversationRow } from "@/components/clinic/support/types";
import { EmptyState, PageHeader } from "@/components/page-parts";
import { buttonVariants } from "@/components/ui/button";
import { apiFetch } from "@/lib/api/client";
import { formatCount, formatDateTime } from "@/lib/format";
import { usePoll } from "@/lib/use-poll";

// Live clinic chat workspace (admin + reception): polls GET /clinic/conversations every 5s via AJAX
// so new patient/staff messages, unread badges, and closed states appear automatically.

const POLL_MS = 5000;

export function ClinicChatClient({
  initialConversations,
  people,
  base,
  desk,
  show,
  apiType,
  selectedId,
}: {
  initialConversations: ConversationRow[];
  people: { id: string; name: string; role: string }[];
  base: string;
  desk: boolean;
  show: string;
  apiType?: string;
  selectedId: string | null;
}) {
  const PATH = `${base}/chat`;
  const [live, setLive] = useState<{ source: ConversationRow[]; data: ConversationRow[] } | null>(null);
  const conversations = live?.source === initialConversations ? live.data : initialConversations;

  const refreshList = useCallback(async () => {
    try {
      const r = await apiFetch<{ data: { items: ConversationRow[] } }>(
        `/api/v1/clinic/conversations${apiType ? `?type=${apiType}` : ""}`,
      );
      setLive((prev) => {
        const current = prev?.source === initialConversations ? prev.data : initialConversations;
        return JSON.stringify(current) === JSON.stringify(r.data.items) ? prev : { source: initialConversations, data: r.data.items };
      });
    } catch {
      // Quietly retry on the next poll.
    }
  }, [apiType, initialConversations]);

  usePoll(refreshList, POLL_MS);

  const patientOf = (c: ConversationRow) => (c.type === "patient_staff" ? c.participants.find((p) => p.role === "patient") : undefined);
  const selected = conversations.find((c) => c.id === selectedId) ?? null;
  const unread = conversations.reduce((n, c) => n + c.unread, 0);

  const keep = (extra: Record<string, string | null>) => {
    const q = new URLSearchParams();
    if (show !== "all") q.set("show", show);
    for (const [k, v] of Object.entries(extra)) if (v) q.set(k, v);
    const s = q.toString();
    return s ? `${PATH}?${s}` : PATH;
  };

  const tab = (label: string, value: string, Icon: typeof MessagesSquare) => (
    <Link
      href={value === "all" ? PATH : `${PATH}?show=${value}`}
      aria-current={show === value ? "page" : undefined}
      className={cn(
        "inline-flex h-12 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-fine:h-9",
        show === value ? "border-2 border-primary bg-brand-soft text-primary" : "border-border-strong bg-card hover:bg-accent",
      )}
    >
      <Icon className="size-4" aria-hidden />
      {label}
    </Link>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Chat"
        description={
          unread
            ? `${formatCount(unread)} unread ${unread === 1 ? "message" : "messages"}. Messages refresh automatically.`
            : desk
              ? "Answer patients' messages and talk with your clinic team."
              : "Talk with your clinic team and patients, and send announcements."
        }
        actions={
          <>
            {!desk && <NewAnnouncementButton staffCount={people.length} base={base} />}
            {people.length > 0 && <NewChatButton staff={people} base={base} />}
          </>
        }
      />

      <div className="grid items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <section aria-label="Conversations" className={cn("min-w-0 space-y-3", selected && "max-lg:hidden")}>
          <nav aria-label="Show" className="flex flex-wrap gap-2">
            {tab("All", "all", MessagesSquare)}
            {tab("Patients", "patients", UserRound)}
            {tab("Staff", "chats", Users)}
            {tab("Announcements", "announcements", Megaphone)}
          </nav>
          {conversations.length ? (
            <ul className="divide-y rounded-2xl border bg-card">
              {conversations.map((c) => (
                <li key={c.id}>
                  <Link
                    href={keep({ c: c.id })}
                    aria-current={c.id === selectedId ? "true" : undefined}
                    className={cn(
                      "flex min-h-16 gap-3 px-4 py-3 outline-none hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                      c.id === selectedId && "bg-brand-soft",
                    )}
                  >
                    {c.type === "announcement" ? (
                      <Megaphone className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
                    ) : c.type === "patient_staff" ? (
                      <UserRound className="mt-0.5 size-5 shrink-0 text-brand" aria-label="Patient chat" />
                    ) : (
                      <MessagesSquare className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={cn("min-w-0 truncate", c.unread ? "font-bold" : "font-medium")}>{c.title}</span>
                        {c.lastMessage && <span className="shrink-0 text-xs text-muted-foreground tabular">{formatDateTime(c.lastMessage.at).split(" · ")[0]}</span>}
                      </span>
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
            <EmptyState
              icon={MessagesSquare}
              title={show === "announcements" ? "No announcements yet." : show === "patients" ? "No patient chats yet." : desk ? "No chats yet." : "No chats yet. Start one with your doctors or reception."}
            />
          )}
        </section>

        <div className={cn("min-w-0", !selected && "max-lg:hidden")}>
          {selected ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link href={keep({})} className="inline-flex h-12 items-center gap-1.5 rounded-lg text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring lg:hidden">
                  <ArrowLeft className="size-4" aria-hidden />
                  All conversations
                </Link>
                {desk && patientOf(selected) && selected.status === "open" && (
                  <Link
                    href={`${base}/book?patient=${patientOf(selected)!.id}&conversation=${selected.id}`}
                    className={cn(buttonVariants({ variant: "outline" }), "ml-auto")}
                  >
                    <CalendarPlus aria-hidden />
                    Book appointment
                  </Link>
                )}
              </div>
              <ChatThread key={selected.id} conversation={selected} onActivity={refreshList} />
            </div>
          ) : (
            <div className="hidden min-h-[28rem] items-center justify-center rounded-2xl border border-dashed bg-card p-6 text-center text-muted-foreground lg:flex">
              Choose a conversation, or start a new chat.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
