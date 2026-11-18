import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, CircleAlert, Inbox, SearchX, Star } from "lucide-react";
import { cn } from "cn";
import { DataTable, Pagination } from "@/components/admin/data-table";
import { TableToolbar } from "@/components/admin/table-toolbar";
import { BarList } from "@/components/charts/bar-list";
import { PriorityBadge, TicketStatusBadge } from "@/components/clinic/support/badges";
import { PRIORITY_LABEL, TYPE_LABEL, type TicketsResponse } from "@/components/clinic/support/types";
import { EmptyState, PageHeader } from "@/components/page-parts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet, listQuery } from "@/lib/backend/api";
import { formatCount, formatDateTime, formatRating } from "@/lib/format";
import { hrefWith, param, type SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Complaints and inquiries - MediLink" };

// Complaints, inquiries and feedback (C11): open work first by priority, filters in the URL, the
// patients' feedback summary, and a page per request for the thread and triage. GET /clinic/tickets.

const PATH = "/admin/tickets";
const KEYS = ["view", "type", "priority", "assignedTo", "search", "page"];

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function TicketsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole("clinic_admin");
  const params = await searchParams;
  const view = param(params, "view") ?? "open";
  const result = await apiGet<TicketsResponse>(`clinic/tickets${listQuery({ ...params, view, limit: "25" }, [...KEYS, "limit"])}`);
  const filtered = ["type", "priority", "assignedTo", "search"].some((k) => param(params, k));

  if (!result.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title="Complaints and inquiries" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load requests</AlertTitle>
          <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const data = result.body.data;
  const c = data.counts;
  const open = c.open + c.in_progress + c.waiting;
  const tab = (label: string, value: string, count?: number) => (
    <Link
      href={value === "open" ? PATH : `${PATH}?view=${value}`}
      aria-current={view === value ? "page" : undefined}
      className={cn(
        "inline-flex h-12 items-center gap-2 rounded-full border px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-fine:h-10",
        view === value ? "border-2 border-primary bg-brand-soft text-primary" : "border-border-strong bg-card hover:bg-accent",
      )}
    >
      {label}
      {count !== undefined && <span className="tabular">({formatCount(count)})</span>}
    </Link>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Complaints and inquiries"
        description={`${formatCount(open)} open: ${formatCount(c.open)} new, ${formatCount(c.in_progress)} in progress, ${formatCount(c.waiting)} waiting for the patient.`}
      />

      <div className="grid items-start gap-6 2xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-4">
          <nav aria-label="View" className="flex flex-wrap gap-2">
            {tab("Open", "open", open)}
            {tab("Resolved and closed", "done", c.resolved + c.closed)}
            {tab("All", "all")}
          </nav>
          <Suspense fallback={<div className="h-20 animate-pulse rounded-xl bg-muted" />}>
            <TableToolbar
              searchLabel="Search"
              searchPlaceholder="Subject, reference, patient name or ID"
              filters={[
                { name: "type", label: "Type", allLabel: "Any type", options: Object.entries(TYPE_LABEL).map(([value, label]) => ({ value, label })) },
                { name: "priority", label: "Priority", allLabel: "Any priority", options: Object.entries(PRIORITY_LABEL).map(([value, label]) => ({ value, label })) },
                {
                  name: "assignedTo",
                  label: "Assigned to",
                  allLabel: "Anyone",
                  options: [{ value: "me", label: "Me" }, { value: "none", label: "Nobody yet" }, ...data.assignees.map((a) => ({ value: a.id, label: a.name }))],
                },
              ]}
            />
          </Suspense>

          <DataTable
            caption="Complaints and inquiries"
            rows={data.items}
            rowKey={(t) => t.id}
            columns={[
              {
                key: "subject",
                header: "Request",
                primary: true,
                cell: (t) => (
                  <Link href={`${PATH}/${t.id}`} className="group block min-w-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                    <span className="block font-semibold break-words text-primary underline-offset-4 group-hover:underline">{t.subject}</span>
                    <span className="block text-sm font-normal text-muted-foreground">
                      {TYPE_LABEL[t.type]} from {t.createdBy?.name ?? "someone"}
                      {t.reference && <span className="font-mono text-xs"> · {t.reference}</span>}
                    </span>
                  </Link>
                ),
              },
              { key: "priority", header: "Priority", cell: (t) => <PriorityBadge priority={t.priority} /> },
              { key: "status", header: "Status", cell: (t) => <TicketStatusBadge status={t.status} /> },
              { key: "assigned", header: "Assigned to", cell: (t) => t.assignedTo?.name ?? <span className="text-muted-foreground">Nobody yet</span> },
              { key: "activity", header: "Last activity", cell: (t) => <span className="text-sm whitespace-nowrap text-muted-foreground tabular">{formatDateTime(t.lastActivityAt)}</span> },
              {
                key: "open",
                header: "Open",
                align: "right",
                cell: (t) => (
                  <Link
                    href={`${PATH}/${t.id}`}
                    aria-label={`Open ${t.subject}`}
                    className="inline-flex h-12 items-center gap-1 rounded-lg px-2 text-sm font-medium text-primary hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring pointer-fine:h-9"
                  >
                    Open
                    <ChevronRight className="size-4" aria-hidden />
                  </Link>
                ),
              },
            ]}
            empty={
              filtered ? (
                <EmptyState icon={SearchX} title="No requests match. Try another search or clear the filters." />
              ) : (
                <EmptyState icon={Inbox} title={view === "open" ? "Nothing waiting. New complaints and inquiries appear here." : "No requests here yet."} />
              )
            }
          />
          {data.pagination.total > data.pagination.limit && (
            <Pagination page={data.pagination.page} pages={data.pagination.pages} total={data.pagination.total} limit={data.pagination.limit} pageHref={(p) => hrefWith(PATH, params, { page: p > 1 ? p : null })} />
          )}
        </div>

        <section aria-labelledby="feedback-summary" className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
          <div>
            <h2 id="feedback-summary" className="flex items-center gap-2 text-base font-semibold">
              <Star className="size-5 text-brand" aria-hidden />
              How patients rated us
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">Ratings left on resolved requests.</p>
          </div>
          {data.feedback.count ? (
            <>
              <p>
                <span className="text-3xl font-bold tracking-[-0.02em] tabular">{formatRating(data.feedback.average ?? 0)}</span>
                <span className="text-muted-foreground"> out of 5, from {formatCount(data.feedback.count)} {data.feedback.count === 1 ? "rating" : "ratings"}</span>
              </p>
              <BarList
                title="Ratings by stars"
                unit="ratings"
                items={data.feedback.byRating.map((r) => ({ key: String(r.rating), label: `${r.rating} ${r.rating === 1 ? "star" : "stars"}`, value: r.count }))}
              />
            </>
          ) : (
            <p className="text-sm text-muted-foreground">No ratings yet. Patients can rate a request once it&apos;s resolved.</p>
          )}
        </section>
      </div>
    </div>
  );
}
