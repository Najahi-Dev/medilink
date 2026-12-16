"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { Lock, MessageSquareText, Send } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { FormMessage } from "@/components/auth/form-message";
import { FieldError } from "@/components/forms/field-error";
import { SearchableSelect } from "@/components/forms/searchable-select";
import { PageHeader } from "@/components/page-parts";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatDateTime } from "@/lib/format";
import { usePoll } from "@/lib/use-poll";
import { PriorityBadge, TicketStatusBadge } from "./badges";
import { QuickReplies } from "./quick-replies";
import { PRIORITY_LABEL, STATUS_LABEL, TYPE_LABEL, type TicketPriority, type TicketStatus, type TicketThread, type TicketType } from "./types";

// One request (C11): the thread (patient on the left, clinic on the right, internal notes marked
// and never shown to the patient), a composer for a reply or a note, and triage (status, priority,
// type, assignee). Polls GET /clinic/tickets/:id every 5s via AJAX so new patient replies,
// staff notes, status changes, and ratings appear automatically without losing unsaved drafts.

const POLL_MS = 5000;

export function TicketWorkspace({ initial, base = "/admin" }: { initial: TicketThread; base?: string }) {
  const [live, setLive] = useState<{ source: TicketThread; data: TicketThread } | null>(null);
  const ticket = live?.source === initial ? live.data : initial;
  const setTicket = useCallback((next: TicketThread) => setLive({ source: initial, data: next }), [initial]);

  const refresh = useCallback(async () => {
    try {
      const result = await apiFetch<{ data: TicketThread }>(`/api/v1/clinic/tickets/${initial.id}`);
      setLive((prev) => {
        const current = prev?.source === initial ? prev.data : initial;
        return JSON.stringify(current) === JSON.stringify(result.data) ? prev : { source: initial, data: result.data };
      });
    } catch {
      // Quietly retry on the next poll.
    }
  }, [initial]);

  usePoll(refresh, POLL_MS);

  const from = ticket.createdBy;

  return (
    <>
      <PageHeader
        title={ticket.subject}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <TicketStatusBadge status={ticket.status} />
            <PriorityBadge priority={ticket.priority} />
            <span>
              {TYPE_LABEL[ticket.type]} from{" "}
              {from?.role === "patient" ? (
                <Link href={`${base}/patients/${from.id}`} className="font-medium text-primary underline-offset-4 hover:underline">
                  {from.name}
                </Link>
              ) : (
                (from?.name ?? "someone")
              )}
              {from?.patientId && <span className="font-mono text-xs"> ({from.patientId})</span>}
            </span>
            {ticket.reference && <span className="font-mono text-xs">{ticket.reference}</span>}
          </span>
        }
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-4">
          <Thread ticket={ticket} />
          <Composer ticket={ticket} onSaved={setTicket} />
        </div>
        <Triage ticket={ticket} onSaved={setTicket} />
      </div>
    </>
  );
}

function Thread({ ticket }: { ticket: TicketThread }) {
  return (
    <section aria-labelledby="thread" className="min-w-0 rounded-2xl border bg-card p-4 sm:p-6">
      <h2 id="thread" className="mb-4 flex items-center gap-2 text-lg font-semibold tracking-[-0.01em]">
        <MessageSquareText className="size-5 text-brand" aria-hidden />
        Conversation
      </h2>
      <ol className="space-y-4" aria-live="polite">
        <li className="max-w-[85%] rounded-2xl rounded-tl-sm bg-surface-subtle px-4 py-3">
          <p className="text-xs font-semibold text-muted-foreground">
            {ticket.createdBy?.name ?? "Requester"} · <span className="tabular">{formatDateTime(ticket.createdAt)}</span>
          </p>
          <p className="mt-1 whitespace-pre-line break-words">{ticket.description}</p>
        </li>
        {ticket.messages.map((m) => (
          <li
            key={m.id}
            className={cn(
              "max-w-[85%] rounded-2xl px-4 py-3",
              m.internal
                ? "ml-auto rounded-tr-sm border border-dashed border-status-pend-border bg-status-pend-bg"
                : m.fromRequester
                  ? "rounded-tl-sm bg-surface-subtle"
                  : "ml-auto rounded-tr-sm bg-brand-soft",
            )}
          >
            <p className={cn("flex flex-wrap items-center gap-1 text-xs font-semibold", m.internal ? "text-status-pend-fg" : "text-muted-foreground")}>
              {m.internal && <Lock className="size-3.5" aria-hidden />}
              {m.internal ? "Internal note" : null}
              {m.internal ? " · " : ""}
              {m.author?.name ?? "Someone"} · <span className="tabular">{formatDateTime(m.createdAt)}</span>
            </p>
            <p className="mt-1 whitespace-pre-line break-words">{m.body}</p>
          </li>
        ))}
      </ol>
      {ticket.feedback && (
        <p className="mt-4 rounded-xl border bg-card p-3 text-sm">
          <span className="font-semibold">Patient&apos;s rating: </span>
          <span className="tabular">{ticket.feedback.rating} out of 5</span>
          {ticket.feedback.comment && <span className="text-muted-foreground"> · {ticket.feedback.comment}</span>}
        </p>
      )}
    </section>
  );
}

function Composer({ ticket, onSaved }: { ticket: TicketThread; onSaved: (t: TicketThread) => void }) {
  const [mode, setMode] = useState<"reply" | "note">("reply");
  const [body, setBody] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const closed = ["resolved", "closed"].includes(ticket.status);
  const toPatient = ticket.createdBy?.role === "patient";

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!body.trim()) return document.getElementById("ticket-body")?.focus();
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<{ data: TicketThread }>(`/api/v1/clinic/tickets/${ticket.id}/messages`, {
        method: "POST",
        json: { body: body.trim(), internal: mode === "note", ...(closed && mode === "reply" && { reopen: true }) },
      });
      onSaved({ ...result.data, assignees: ticket.assignees });
      setBody("");
      setSubmitted(false);
      toast.success(mode === "note" ? "Note added" : `Reply sent${toPatient ? " and the patient told" : ""}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={send} noValidate className="space-y-3 rounded-2xl border bg-card p-4 sm:p-6">
      <fieldset>
        <legend className="sr-only">Write</legend>
        <div className="grid gap-2 min-[360px]:grid-cols-2">
          {(
            [
              ["reply", "Reply to the requester", "They're notified"],
              ["note", "Internal note", "Only clinic staff see it"],
            ] as const
          ).map(([value, label, hint]) => (
            <label
              key={value}
              className={cn(
                "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                mode === value ? "border-2 border-primary bg-brand-soft" : "border-border-strong hover:bg-accent",
              )}
            >
              <input type="radio" name="ticket-mode" className="size-5 shrink-0 accent-primary" checked={mode === value} onChange={() => setMode(value)} />
              <span>
                <span className="block font-medium">{label}</span>
                <span className="block text-xs text-muted-foreground">{hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <Label htmlFor="ticket-body" className="sr-only">
        {mode === "note" ? "Internal note" : "Reply"}
      </Label>
      <textarea
        id="ticket-body"
        rows={4}
        maxLength={5000}
        value={body}
        placeholder={mode === "note" ? "For the clinic team only" : "Write your reply"}
        onChange={(e) => setBody(e.currentTarget.value)}
        aria-invalid={submitted && !body.trim() ? true : undefined}
        aria-describedby={submitted && !body.trim() ? "ticket-body-error" : undefined}
        className={cn(
          "w-full min-w-0 rounded-lg border border-input px-3.5 py-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive",
          mode === "note" ? "bg-status-pend-bg" : "bg-card dark:bg-input/30",
        )}
      />
      <FieldError id="ticket-body-error" message={submitted && !body.trim() ? (mode === "note" ? "Write the note first." : "Write the reply first.") : null} />
      {mode === "reply" && toPatient && (
        <QuickReplies
          onPick={(text) => {
            setBody(text);
            document.getElementById("ticket-body")?.focus();
          }}
        />
      )}
      {closed && mode === "reply" && <p className="text-sm text-muted-foreground">This request is {STATUS_LABEL[ticket.status].toLowerCase()}. Replying reopens it.</p>}
      <FormMessage id="ticket-compose-message" error={error} />
      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
          {pending ? <Loader size="sm" label="Sending" className="text-current" /> : mode === "note" ? <Lock aria-hidden /> : <Send aria-hidden />}
          {mode === "note" ? "Add note" : "Send reply"}
        </Button>
      </div>
    </form>
  );
}

function Triage({ ticket, onSaved }: { ticket: TicketThread; onSaved: (t: TicketThread) => void }) {
  const [edits, setEdits] = useState<Partial<{ status: TicketStatus; priority: TicketPriority; type: TicketType; assignee: string }>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const remoteAssignee = ticket.assignedTo?.id ?? "";
  const status = edits.status ?? ticket.status;
  const priority = edits.priority ?? ticket.priority;
  const type = edits.type ?? ticket.type;
  const assignee = edits.assignee ?? remoteAssignee;

  const dirty = status !== ticket.status || priority !== ticket.priority || type !== ticket.type || assignee !== remoteAssignee;

  const save = async () => {
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<{ data: TicketThread }>(`/api/v1/clinic/tickets/${ticket.id}`, {
        method: "PATCH",
        json: { status, priority, type, assignedTo: assignee || null },
      });
      const updated = { ...result.data, assignees: ticket.assignees };
      setEdits({});
      onSaved(updated);
      toast.success("Request updated");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  };

  // Five or fewer options: chips (native radios), not a dropdown (UI rules §5).
  const select = (id: string, label: string, value: string, set: (v: string) => void, options: [string, string][]) => (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([v, l]) => (
          <label
            key={v}
            className={cn(
              "inline-flex h-12 cursor-pointer items-center rounded-full border px-3.5 text-sm font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring pointer-fine:h-9",
              value === v ? "border-2 border-primary bg-brand-soft text-primary" : "border-border-strong bg-card hover:bg-accent",
            )}
          >
            <input type="radio" name={id} className="sr-only" checked={value === v} onChange={() => set(v)} />
            {l}
          </label>
        ))}
      </div>
    </fieldset>
  );

  return (
    <section aria-labelledby="triage" className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 sm:p-6 xl:sticky xl:top-20">
      <h2 id="triage" className="text-lg font-semibold tracking-[-0.01em]">
        Handling
      </h2>
      {select("ticket-status", "Status", status, (v) => setEdits((e) => ({ ...e, status: v as TicketStatus })), Object.entries(STATUS_LABEL))}
      {select("ticket-priority", "Priority", priority, (v) => setEdits((e) => ({ ...e, priority: v as TicketPriority })), Object.entries(PRIORITY_LABEL))}
      {select("ticket-type", "Type", type, (v) => setEdits((e) => ({ ...e, type: v as TicketType })), Object.entries(TYPE_LABEL))}
      <SearchableSelect
        id="ticket-assignee"
        label="Assigned to"
        options={ticket.assignees.map((a) => ({ value: a.id, label: `${a.name} (${a.role === "clinic_admin" ? "clinic admin" : "reception"})` }))}
        value={assignee}
        onChange={(v) => setEdits((e) => ({ ...e, assignee: v }))}
        allLabel="Nobody yet"
        searchPlaceholder="Search staff…"
        emptyText="No staff member matches"
      />
      {["resolved", "closed"].includes(status) && status !== ticket.status && (
        <p className="text-sm text-muted-foreground">The requester is told and can rate how it was handled.</p>
      )}
      <FormMessage id="ticket-triage-message" error={error} />
      <Button className="w-full" onClick={save} disabled={!dirty || pending}>
        {pending && <Loader size="sm" label="Saving" />}
        Save changes
      </Button>
    </section>
  );
}
