import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CircleAlert } from "lucide-react";
import { PriorityBadge, TicketStatusBadge } from "@/components/clinic/support/badges";
import { TicketWorkspace } from "@/components/clinic/support/ticket-workspace";
import { TYPE_LABEL, type TicketThread } from "@/components/clinic/support/types";
import { PageHeader } from "@/components/page-parts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";

export const metadata: Metadata = { title: "Request - MediLink" };

// One complaint, inquiry or feedback (C11). GET /clinic/tickets/:id.

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("clinic_admin");
  const { id } = await params;
  const result = /^[a-f0-9]{24}$/i.test(id) ? await apiGet<TicketThread>(`clinic/tickets/${id}`) : null;
  const back = (
    <Link href="/admin/tickets" className="inline-flex h-12 items-center gap-1.5 rounded-lg text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring pointer-fine:h-9">
      <ArrowLeft className="size-4" aria-hidden />
      All requests
    </Link>
  );

  if (!result?.ok) {
    return (
      <div className="space-y-6">
        {back}
        <PageHeader title="Request" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t find this request</AlertTitle>
          <AlertDescription>{result?.body.message || "It may belong to another clinic. Go back to the list and try again."}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const t = result.body.data;
  const from = t.createdBy;
  return (
    <div className="space-y-6">
      {back}
      <PageHeader
        title={t.subject}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <TicketStatusBadge status={t.status} />
            <PriorityBadge priority={t.priority} />
            <span>
              {TYPE_LABEL[t.type]} from{" "}
              {from?.role === "patient" ? (
                <Link href={`/admin/patients/${from.id}`} className="font-medium text-primary underline-offset-4 hover:underline">
                  {from.name}
                </Link>
              ) : (
                (from?.name ?? "someone")
              )}
              {from?.patientId && <span className="font-mono text-xs"> ({from.patientId})</span>}
            </span>
            {t.reference && <span className="font-mono text-xs">{t.reference}</span>}
          </span>
        }
      />
      <TicketWorkspace initial={t} />
    </div>
  );
}
