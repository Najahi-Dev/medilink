"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatDateTime } from "@/lib/format";
import { usePoll } from "@/lib/use-poll";
import type { ThreadMessage } from "./types";

// One chat with a clinic (PT-7). Refreshes every few seconds via AJAX while the tab is visible;
// opening it marks the clinic's messages read. GET /patient/conversations/:id, POST /conversations/:id/messages.

const POLL_MS = 5000;

export function PatientThread({
  id,
  title,
  clinic,
  closed: initialClosed,
  onActivity,
}: {
  id: string;
  title: string;
  clinic: string;
  closed: boolean;
  onActivity?: () => void;
}) {
  const [messages, setMessages] = useState<ThreadMessage[] | null>(null);
  const [polledClosed, setPolledClosed] = useState<boolean | null>(null);
  const closed = polledClosed ?? initialClosed;
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const lastId = useRef<string | null>(null);
  const firstLoad = useRef(true);
  const onActivityRef = useRef(onActivity);

  useEffect(() => {
    onActivityRef.current = onActivity;
  });

  const load = useCallback(async () => {
    try {
      const r = await apiFetch<{ data: { status?: "open" | "closed"; items: ThreadMessage[] } }>(`/api/v1/patient/conversations/${id}`);
      if (r.data.status !== undefined) {
        const nextClosed = r.data.status === "closed";
        setPolledClosed((prev) => (prev === nextClosed ? prev : nextClosed));
      }
      let changed = false;
      setMessages((prev) => {
        if (prev && prev.length === r.data.items.length && prev.at(-1)?.id === r.data.items.at(-1)?.id) return prev;
        changed = true;
        return r.data.items;
      });
      setError(null);
      if (firstLoad.current || changed) {
        firstLoad.current = false;
        onActivityRef.current?.();
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't load the messages.");
      setMessages((m) => m ?? []);
    }
  }, [id]);

  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    return () => clearTimeout(first);
  }, [load]);

  usePoll(load, POLL_MS);

  useEffect(() => {
    const newest = messages?.at(-1)?.id ?? null;
    if (newest && newest !== lastId.current) {
      lastId.current = newest;
      end.current?.scrollIntoView({ block: "end" });
    }
  }, [messages]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    setSending(true);
    setError(null);
    try {
      await apiFetch(`/api/v1/conversations/${id}/messages`, { method: "POST", json: { body: body.trim() } });
      setBody("");
      await load();
      onActivityRef.current?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't send your message. Try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <section aria-labelledby={`t-${id}`} className="flex min-h-[28rem] flex-col rounded-2xl border bg-card">
      <div className="border-b px-4 py-3 sm:px-5">
        <h2 id={`t-${id}`} className="font-semibold break-words">
          {title}
        </h2>
        <p className="text-sm text-muted-foreground">
          {clinic}
          {closed && " · Closed"}
        </p>
      </div>
      <div className="max-h-[60dvh] min-h-64 flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-5" aria-live="polite" aria-busy={messages === null}>
        {error && <p className="text-sm text-status-canc-fg">{error}</p>}
        {messages === null ? (
          <div className="flex justify-center py-10">
            <Loader label="Loading messages" />
          </div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className={cn("max-w-[85%] rounded-2xl px-4 py-2.5", m.fromMe ? "ml-auto rounded-tr-sm bg-brand-soft" : "rounded-tl-sm bg-surface-subtle")}>
              <p className="text-xs font-semibold text-muted-foreground">
                {m.author} · <span className="tabular">{formatDateTime(m.at)}</span>
              </p>
              <p className="mt-0.5 whitespace-pre-line break-words">{m.body}</p>
            </div>
          ))
        )}
        <div ref={end} />
      </div>
      {closed ? (
        <p className="border-t px-4 py-3 text-sm text-muted-foreground sm:px-5">The clinic closed this chat. Start a new message if you need anything else.</p>
      ) : (
        <form onSubmit={send} className="flex items-end gap-2 border-t px-4 py-3 sm:px-5">
          <Label htmlFor={`compose-${id}`} className="sr-only">
            Message
          </Label>
          <textarea
            id={`compose-${id}`}
            rows={2}
            maxLength={5000}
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
