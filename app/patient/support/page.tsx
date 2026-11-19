import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, CircleAlert, LifeBuoy } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/page-parts";
import { RequestStatus } from "@/components/patient/request-status";
import { NewRequestForm } from "@/components/patient/support-forms";
import { REQUEST_TYPE, type ClinicOption, type TicketRow } from "@/components/patient/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { formatCount, formatDateTime } from "@/lib/format";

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
          ) : list.body.data.items.length ? (
            <ul className="divide-y rounded-2xl border bg-card">
              {list.body.data.items.map((t) => (
                <li key={t.id}>
                  <Link href={`/patient/support/${t.id}`} className="flex gap-3 px-4 py-3 hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium break-words">{t.subject}</span>
                      <span className="block text-sm text-muted-foreground">
                        {REQUEST_TYPE[t.type]}
                        {t.clinic && ` · ${t.clinic}`}
                        {t.reference && <span className="font-mono text-xs"> · {t.reference}</span>}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <RequestStatus status={t.status} />
                        <span className="tabular">Updated {formatDateTime(t.updatedAt)}</span>
                        {t.replies > 0 && (
                          <span className="tabular">
                            {formatCount(t.replies)} {t.replies === 1 ? "reply" : "replies"}
                          </span>
                        )}
                      </span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 self-center text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={LifeBuoy} title="No requests yet." />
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
