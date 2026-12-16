import type { Metadata } from "next";
import { CircleAlert } from "lucide-react";
import { PageHeader } from "@/components/page-parts";
import { PatientMessagesClient } from "@/components/patient/messages-client";
import type { ClinicOption, ConversationRow } from "@/components/patient/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { param, type SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Messages - MediLink" };

// Messages (PT-7, P13): my chats with clinics. ?c=<id> opens one; ?new=<clinicId>[&appointment=<id>]
// starts one (from an appointment). On phones the list and the chat are separate views.
// GET /patient/conversations, /patient/clinics.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function MessagesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole("patient");
  const params = await searchParams;
  const [list, clinics] = await Promise.all([apiGet<{ items: ConversationRow[] }>("patient/conversations"), apiGet<{ items: ClinicOption[] }>("patient/clinics")]);
  if (!list.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title="Messages" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load your messages</AlertTitle>
          <AlertDescription>{list.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      </div>
    );
  }
  const newFor = param(params, "new");
  const composing = newFor !== undefined;

  return (
    <PatientMessagesClient
      initialItems={list.body.data.items}
      clinics={clinics.ok ? clinics.body.data.items : []}
      selectedId={param(params, "c") ?? null}
      composing={composing}
      initialClinic={newFor || null}
      appointmentId={param(params, "appointment") ?? null}
    />
  );
}
