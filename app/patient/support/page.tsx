import type { Metadata } from "next";
import { CircleAlert } from "lucide-react";
import { PageHeader } from "@/components/page-parts";
import { NewRequestForm } from "@/components/patient/support-forms";
import { SupportListClient } from "@/components/patient/support-list-client";
import type { ClinicOption, TicketRow } from "@/components/patient/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";

export const metadata: Metadata = { title: "Support - MediLink" };

// Support requests (PT-8, P14): send a question, complaint or feedback; see my requests and their
// status. GET /patient/tickets, /patient/clinics.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function SupportPage() {
  await requireRole("patient");
  const [list, clinics] = await Promise.all([apiGet<{ items: TicketRow[] }>("patient/tickets"), apiGet<{ items: ClinicOption[] }>("patient/clinics")]);
  return (
    <div className="space-y-6">
      <PageHeader title="Support" description="Ask a question, raise a concern or tell us how we did. We reply here and let you know." />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        <section aria-labelledby="mine" className="min-w-0 space-y-3 lg:order-2">
          <h2 id="mine" className="text-[1.375rem] font-semibold tracking-[-0.015em]">
            My requests
          </h2>
          {!list.ok ? (
            <Alert variant="error" role="alert">
              <CircleAlert aria-hidden />
              <AlertTitle>We couldn&apos;t load your requests</AlertTitle>
              <AlertDescription>{list.body.message || "Please refresh the page in a moment."}</AlertDescription>
            </Alert>
          ) : (
            <SupportListClient initialItems={list.body.data.items} />
          )}
        </section>
        <section aria-labelledby="new" className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 sm:p-6 lg:order-1">
          <h2 id="new" className="text-[1.375rem] font-semibold tracking-[-0.015em]">
            New request
          </h2>
          <NewRequestForm clinics={clinics.ok ? clinics.body.data.items : []} />
        </section>
      </div>
    </div>
  );
}
