import Link from "next/link";
import { ArrowLeft, CalendarPlus, CircleAlert, Megaphone, MessagesSquare, UserRound, Users } from "lucide-react";
import { cn } from "cn";
import { NewAnnouncementButton, NewChatButton } from "@/components/clinic/chat/chat-actions";
import { ChatThread } from "@/components/clinic/chat/chat-thread";
import type { StaffResponse } from "@/components/clinic/staff/types";
import type { ConversationRow } from "@/components/clinic/support/types";
import { EmptyState, PageHeader } from "@/components/page-parts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import type { Role } from "@/lib/types";
import { apiGet } from "@/lib/backend/api";
import { formatCount, formatDateTime } from "@/lib/format";
import { param, type SearchParams } from "@/lib/url-state";

// Chat and announcements (C12, RC-6): conversations with clinic staff and with patients (any
// patient chat at the clinic, so the front desk can answer), plus announcements (sent by clinic
// admins). The chosen conversation is ?c=<id>; on phones the list and the conversation are
// separate views. At the desk a patient chat offers "Book for this patient".
// GET /clinic/conversations, /clinic/staff (admins) or /clinic/colleagues (reception).


/** Shared by /admin and /reception: `base` is the area's path, `role` the role that may open it. */
export async function ChatView({ searchParams, base = "/admin", role = "clinic_admin" }: { searchParams: Promise<SearchParams>; base?: string; role?: Role }) {
  await requireRole(role);
  const PATH = `${base}/chat`;
  const params = await searchParams;
  const desk = role === "reception";
  const show = param(params, "show") ?? "all";
  const typeOf: Record<string, string> = { chats: "admin_staff", patients: "patient_staff", announcements: "announcement" };
  const [list, staff] = await Promise.all([
    apiGet<{ items: ConversationRow[] }>(`clinic/conversations${typeOf[show] ? `?type=${typeOf[show]}` : ""}`),
    desk ? apiGet<{ items: { id: string; name: string; role: string }[] }>("clinic/colleagues") : apiGet<StaffResponse>("clinic/staff?role=all&status=active"),
  ]);

  if (!list.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title="Chat" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load your chats</AlertTitle>
          <AlertDescription>{list.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const conversations = list.body.data.items;
  const people = staff.ok
    ? (staff.body.data.items as { id: string; name: string; role: string; isSelf?: boolean; state?: string }[])
        .filter((p) => !p.isSelf && p.state !== "inactive")
        .map((p) => ({ id: p.id, name: p.name, role: p.role }))
    : [];
  const patientOf = (c: ConversationRow) => (c.type === "patient_staff" ? c.participants.find((p) => p.role === "patient") : undefined);
  const selectedId = param(params, "c");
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
            ? `${formatCount(unread)} unread ${unread === 1 ? "message" : "messages"}. Messages refresh every few seconds.`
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
              <ChatThread key={selected.id} conversation={selected} />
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
