import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { CircleAlert, Clock, FileClock, SearchX, TriangleAlert } from "lucide-react";
import { DataTable, Pagination } from "@/components/admin/data-table";
import { ExportButton } from "@/components/admin/export-button";
import { TableToolbar } from "@/components/admin/table-toolbar";
import { EmptyState, PageHeader } from "@/components/page-parts";
import { StatusBadge } from "@/components/status-badge";
import { AuditDetails } from "@/components/super-admin/audit/audit-details";
import { AuditExtraFilters } from "@/components/super-admin/audit/audit-extra-filters";
import { actionLabel, areaLabel, type AuditRow } from "@/components/super-admin/audit/labels";
import { ROLE_NAME, ROLE_ORDER } from "@/components/super-admin/users/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { apiGet, listQuery, type Paginated } from "@/lib/backend/api";
import { formatDateTime } from "@/lib/format";
import { hrefWith, param, sortFrom, type SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Audit logs - MediLink" };

const PATH = "/super-admin/audit-logs";
const FILTER_KEYS = ["search", "area", "role", "result", "clinicId", "flagged", "offHours", "startDate", "endDate"];
type ListResponse = Paginated<AuditRow> & {
  filters: { areas: string[]; clinics: { id: string; name: string; code: string }[]; timezone: string; workingHours: { start: number; end: number } };
};

// Read-only audit log (S7): every sign-in, account and data change, newest first. Filters live in
// the URL; Export downloads exactly the filtered rows as CSV.

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function AuditLogsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole("super_admin");
  const params = await searchParams;
  const sort = sortFrom(params, { by: "createdAt", order: "desc" });
  const filterQuery = listQuery(params, FILTER_KEYS);
  const result = await apiGet<ListResponse>(
    `audit-logs${listQuery({ ...params, sortBy: "createdAt", sortOrder: sort.order, limit: "25" }, ["page", "limit", "sortBy", "sortOrder", ...FILTER_KEYS])}`,
  );
  const filtered = FILTER_KEYS.some((key) => param(params, key));
  const data = result.ok ? result.body.data : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit logs"
        description={
          data
            ? `Every sign-in, account change and data change, newest first. Times are clinic time; "out of hours" means before ${String(data.filters.workingHours.start).padStart(2, "0")}:00 or from ${data.filters.workingHours.end}:00.`
            : "Every sign-in, account change and data change, newest first."
        }
        actions={<ExportButton path="audit-logs/export" query={filterQuery} label="Export CSV" />}
      />

      {!result.ok || !data ? (
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load the audit log</AlertTitle>
          <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      ) : (
        <>
          <div className="space-y-3">
            <Suspense fallback={<div className="h-20 animate-pulse rounded-xl bg-muted" />}>
              <TableToolbar
                searchLabel="Search the log"
                searchPlaceholder="Name, email, action or IP address"
                filters={[
                  { name: "area", label: "Area", allLabel: "All areas", options: data.filters.areas.map((area) => ({ value: area, label: areaLabel(area) })) },
                  {
                    name: "role",
                    label: "Role",
                    allLabel: "All roles",
                    options: [...ROLE_ORDER.map((role) => ({ value: role, label: ROLE_NAME[role] })), { value: "anonymous", label: "Not signed in" }],
                  },
                  {
                    name: "result",
                    label: "Result",
                    allLabel: "Any result",
                    options: [
                      { value: "success", label: "Succeeded" },
                      { value: "failure", label: "Failed" },
                    ],
                  },
                  {
                    name: "clinicId",
                    label: "Clinic",
                    allLabel: "All clinics",
                    options: data.filters.clinics.map((clinic) => ({ value: clinic.id, label: `${clinic.name} (${clinic.code})` })),
                  },
                ]}
              />
            </Suspense>
            <Suspense fallback={<div className="h-12 animate-pulse rounded-xl bg-muted" />}>
              <AuditExtraFilters />
            </Suspense>
          </div>

          <DataTable
            caption="Audit log entries"
            rows={data.items}
            rowKey={(row) => row.id}
            sort={{ by: "createdAt", order: sort.order }}
            sortHref={(by, order) => hrefWith(PATH, params, { sortBy: by, sortOrder: order, page: null })}
            columns={[
              {
                key: "time",
                header: "When",
                sortKey: "createdAt",
                cell: (row) => (
                  <span className="block">
                    <span className="block tabular whitespace-nowrap">{formatDateTime(row.createdAt)}</span>
                    {row.offHours && (
                      <span className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold tracking-[0.02em] text-status-pend-fg">
                        <Clock className="size-3.5" aria-hidden />
                        Out of hours
                      </span>
                    )}
                  </span>
                ),
              },
              {
                key: "event",
                header: "Event",
                primary: true,
                cell: (row) => (
                  <span className="block min-w-0">
                    <span className="flex items-start gap-1.5 font-semibold">
                      {row.flagged && <TriangleAlert className="mt-0.5 size-4 shrink-0 text-status-pend-fg" aria-label="Flagged" />}
                      {actionLabel(row.action)}
                    </span>
                    <span className="block font-mono text-xs font-normal break-all text-muted-foreground">{row.action}</span>
                  </span>
                ),
              },
              {
                key: "who",
                header: "Who",
                cell: (row) => (
                  <span className="block min-w-0">
                    <span className="block break-words">{row.actor?.name ?? (row.subject ? (row.result === "failure" ? `Someone signing in as ${row.subject.name}` : `${row.subject.name} (signing in)`) : "Not signed in")}</span>
                    <span className="block text-sm text-muted-foreground">{row.actorRole === "anonymous" ? "No role" : ROLE_NAME[row.actorRole]}</span>
                  </span>
                ),
              },
              {
                key: "where",
                header: "Clinic / IP",
                hideOnMobile: true,
                cell: (row) => (
                  <span className="block min-w-0">
                    {row.clinic ? <span className="block">{row.clinic.name}</span> : null}
                    <span className="block font-mono text-xs text-muted-foreground">{row.ip ?? "-"}</span>
                  </span>
                ),
              },
              {
                key: "result",
                header: "Result",
                cell: (row) => (row.result === "failure" ? <StatusBadge status="cancelled">Failed</StatusBadge> : <StatusBadge status="confirmed">Succeeded</StatusBadge>),
              },
            ]}
            actions={(row) => <AuditDetails row={row} />}
            empty={
              filtered ? (
                <EmptyState
                  icon={SearchX}
                  title="No log entries match these filters."
                  action={
                    <Link href={PATH} className={buttonVariants({ variant: "outline" })}>
                      Clear filters
                    </Link>
                  }
                />
              ) : (
                <EmptyState icon={FileClock} title="Nothing has been logged yet." />
              )
            }
          />

          <Pagination
            page={data.pagination.page}
            pages={data.pagination.pages}
            total={data.pagination.total}
            limit={data.pagination.limit}
            pageHref={(page) => hrefWith(PATH, params, { page })}
          />
        </>
      )}
    </div>
  );
}
