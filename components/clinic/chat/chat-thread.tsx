"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Lock, Megaphone, Send } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { QuickReplies } from "@/components/clinic/support/quick-replies";
import type { ConversationRow } from "@/components/clinic/support/types";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatDateTime } from "@/lib/format";
import { usePoll } from "@/lib/use-poll";

// One conversation (C12): the latest 100 messages, refreshed every 5 seconds via AJAX while the
// tab is visible, and a composer. Announcements are one-way. GET/POST /conversations/:id/messages.

type Message = { _id: string; senderId: string; body: string; createdAt: string; isAnnouncement?: boolean };
const POLL_MS = 5000;

export function ChatThread({ conversation, onActivity }: { conversation: ConversationRow; onActivity?: () => void }) {
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const lastId = useRef<string | null>(null);
  const markedRead = useRef(false);
  const onActivityRef = useRef(onActivity);

  useEffect(() => {
    onActivityRef.current = onActivity;
  });

  const names = new Map(conversation.participants.map((p) => [p.id, p]));
  const announcement = conversation.type === "announcement";
  const closed = conversation.status === "closed";

  const load = useCallback(async () => {
    try {
      const result = await apiFetch<{ data: { items: Message[] } }>(`/api/v1/conversations/${conversation.id}/messages?limit=100&sortBy=createdAt&sortOrder=desc`);
      const ordered = [...result.data.items].reverse();
      let changed = false;
      setMessages((prev) => {
        if (prev && prev.length === ordered.length && prev.at(-1)?._id === ordered.at(-1)?._id) return prev;
        changed = true;
        return ordered;
      });
      setError(null);
      if ((!markedRead.current && conversation.unread > 0) || changed) {
        markedRead.current = true;
        onActivityRef.current?.();
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't load the messages.");
    }
  }, [conversation.id, conversation.unread]);

  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    return () => clearTimeout(first);
  }, [load]);

  usePoll(load, POLL_MS);

  useEffect(() => {
    const newest = messages?.at(-1)?._id ?? null;
    if (newest && newest !== lastId.current) {
      lastId.current = newest;
      endRef.current?.scrollIntoView({ block: "end" });
    }
  }, [messages]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    setSending(true);
    try {
      await apiFetch(`/api/v1/conversations/${conversation.id}/messages`, { method: "POST", json: { body: body.trim() } });
      setBody("");
      await load();
      onActivityRef.current?.();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "We couldn't send the message. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <section aria-labelledby={`chat-${conversation.id}`} className="flex min-h-[28rem] min-w-0 flex-col rounded-2xl border bg-card">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h2 id={`chat-${conversation.id}`} className="flex items-center gap-2 font-semibold break-words">
            {announcement && <Megaphone className="size-4 shrink-0 text-brand" aria-hidden />}
            {conversation.title}
          </h2>
          <p className="text-xs text-muted-foreground">
            {announcement
              ? `Announcement to ${conversation.recipientCount} ${conversation.recipientCount === 1 ? "person" : "people"}`
              : conversation.participants.filter((p) => !p.isMe).map((p) => p.name).join(", ")}
            {closed && " · Closed"}
          </p>
        </div>
        {!announcement && !closed && (
          <ConfirmDialog
            trigger={
              <Button variant="ghost" size="sm" className="h-12 pointer-fine:h-9">
                <Lock aria-hidden />
                Close chat
              </Button>
            }
            title="Close this chat?"
            description="Nobody can add messages after it's closed. The messages stay readable."
            confirmLabel="Close chat"
            cancelLabel="Keep it open"
            icon={Lock}
            onConfirm={async () => {
              await apiFetch(`/api/v1/conversations/${conversation.id}/close`, { method: "POST" });
              toast.success("Chat closed");
              onActivityRef.current?.();
            }}
          />
        )}
      </div>

      <div className="max-h-[60dvh] min-h-64 flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-5" aria-live="polite" aria-busy={messages === null}>
        {error && <p className="text-sm text-status-canc-fg">{error}</p>}
        {messages === null ? (
          <div className="flex justify-center py-10">
            <Loader label="Loading messages" />
          </div>
        ) : messages.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">No messages yet. Say hello.</p>
        ) : (
          messages.map((m) => {
            const author = names.get(m.senderId);
            const mine = Boolean(author?.isMe);
            return (
              <div key={m._id} className={cn("max-w-[85%] rounded-2xl px-4 py-2.5", mine ? "ml-auto rounded-tr-sm bg-brand-soft" : "rounded-tl-sm bg-surface-subtle")}>
                <p className="text-xs font-semibold text-muted-foreground">
                  {mine ? "You" : (author?.name ?? "Former member")} · <span className="tabular">{formatDateTime(m.createdAt)}</span>
                </p>
                <p className="mt-0.5 whitespace-pre-line break-words">{m.body}</p>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {announcement ? (
        <p className="border-t px-4 py-3 text-sm text-muted-foreground sm:px-5">Announcements are one-way. Start a chat to discuss it with someone.</p>
      ) : closed ? (
        <p className="border-t px-4 py-3 text-sm text-muted-foreground sm:px-5">This chat is closed. Start a new one to continue.</p>
      ) : (
        <form onSubmit={send} className="flex flex-wrap items-end gap-2 border-t px-4 py-3 pb-safe sm:px-5">
          {conversation.type === "patient_staff" && (
            <QuickReplies
              className="basis-full justify-start sm:basis-auto"
              onPick={(text) => {
                setBody(text);
                document.getElementById(`compose-${conversation.id}`)?.focus();
              }}
            />
          )}
          <Label htmlFor={`compose-${conversation.id}`} className="sr-only">
            Message
          </Label>
          <textarea
            id={`compose-${conversation.id}`}
            rows={2}
            maxLength={10000}
            value={body}
            placeholder="Write a message"
            onChange={(e) => setBody(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                (e.currentTarget.form as HTMLFormElement).requestSubmit();
              }
            }}
            className="min-w-0 flex-1 resize-none rounded-lg border border-input bg-card px-3.5 py-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          />
          <Button type="submit" size="icon" disabled={sending || !body.trim()} aria-label="Send message">
            {sending ? <Loader size="sm" label="Sending" className="text-current" /> : <Send aria-hidden />}
          </Button>
        </form>
      )}
    </section>
  );
}
