import { CircleAlert } from "lucide-react";
import { ClinicChatClient } from "@/components/clinic/chat/chat-client";
import type { StaffResponse } from "@/components/clinic/staff/types";
import type { ConversationRow } from "@/components/clinic/support/types";
import { PageHeader } from "@/components/page-parts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import type { Role } from "@/lib/types";
import { apiGet } from "@/lib/backend/api";
import { param, type SearchParams } from "@/lib/url-state";

// Chat and announcements (C12, RC-6): conversations with clinic staff and with patients (any
// patient chat at the clinic, so the front desk can answer), plus announcements (sent by clinic
// admins). The chosen conversation is ?c=<id>; on phones the list and the conversation are
// separate views. At the desk a patient chat offers "Book for this patient".
// GET /clinic/conversations, /clinic/staff (admins) or /clinic/colleagues (reception).

/** Shared by /admin and /reception: `base` is the area's path, `role` the role that may open it. */
export async function ChatView({ searchParams, base = "/admin", role = "clinic_admin" }: { searchParams: Promise<SearchParams>; base?: string; role?: Role }) {
  await requireRole(role);
  const params = await searchParams;
  const desk = role === "reception";
  const show = param(params, "show") ?? "all";
  const typeOf: Record<string, string> = { chats: "admin_staff", patients: "patient_staff", announcements: "announcement" };
  const apiType = typeOf[show];
  const [list, staff] = await Promise.all([
    apiGet<{ items: ConversationRow[] }>(`clinic/conversations${apiType ? `?type=${apiType}` : ""}`),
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

  const people = staff.ok
    ? (staff.body.data.items as { id: string; name: string; role: string; isSelf?: boolean; state?: string }[])
        .filter((p) => !p.isSelf && p.state !== "inactive")
        .map((p) => ({ id: p.id, name: p.name, role: p.role }))
    : [];

  return (
    <ClinicChatClient
      initialConversations={list.body.data.items}
      people={people}
      base={base}
      desk={desk}
      show={show}
      apiType={apiType}
      selectedId={param(params, "c") ?? null}
    />
  );
}
