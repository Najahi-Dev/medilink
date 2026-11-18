import type { Metadata } from "next";
import { Suspense } from "react";
import {
  BadgeDollarSign,
  CalendarCheck2,
  CalendarDays,
  CalendarX2,
  CircleAlert,
  Star,
  UserX,
} from "lucide-react";
import { DataTable } from "@/components/admin/data-table";
import { ExportButton } from "@/components/admin/export-button";
import { BarList } from "@/components/charts/bar-list";
import { ColumnChart } from "@/components/charts/column-chart";
import { PageHeader, StatTile } from "@/components/page-parts";
import { StatusBadge } from "@/components/status-badge";
import { ReportFilters } from "@/components/super-admin/reports/report-filters";
import {
  GROUPS,
  formatMetric,
  metricOf,
  metricValue,
  type Report,
  type ReportRow,
} from "@/components/super-admin/reports/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet, listQuery } from "@/lib/backend/api";
import {
  formatCount,
  formatDayKey,
  formatMonthKey,
  formatMonthKeyShort,
  formatPercent,
  formatRating,
} from "@/lib/format";
import { param, type SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Reports - MediLink" };

// Cross-clinic reports (S6): choose a period, clinics, a grouping and a measure; compare the
// groups in a chart, read every number in the table and download the same rows as CSV.
// Data: GET /reports/cross-clinic (clinic-local days, rescheduled appointments left out).

const QUERY_KEYS = ["startDate", "endDate", "groupBy", "clinicIds"];
const MAX_BARS = 12;

function Panel({
  id,
  title,
  description,
  children,
  className,
}: {
  id: string;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={id}
      className={`min-w-0 rounded-2xl border bg-card p-4 sm:p-6 ${className ?? ""}`}
    >
      <div className="mb-5">
        <h2 id={id} className="text-base font-semibold">
          {title}
        </h2>
        {description && (
          <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}

const rowLabel = (row: ReportRow, groupBy: Report["groupBy"]) =>
  groupBy === "month" ? formatMonthKey(row.key) : row.label;

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireRole("super_admin");
  const params = await searchParams;
  const query = listQuery(params, QUERY_KEYS);
  const result = await apiGet<Report>(`reports/cross-clinic${query}`);
  const metric = metricOf(param(params, "metric"));

  if (!result.ok) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Reports"
          description="Compare clinics, services, doctors and months."
        />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load this report</AlertTitle>
          <AlertDescription>
            {result.body.message || "Please refresh the page in a moment."}
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const report = result.body.data;
  const { totals, range, currency, groupBy } = report;
  const group = GROUPS.find((g) => g.value === groupBy) ?? GROUPS[0];
  const fmt = (value: number | null) =>
    formatMetric(value, metric.style, currency);
  const exportQuery = `${query ? `${query}&` : "?"}format=csv`;

  // Chart rows: groups with a value for this measure, best first (months stay in order).
  const measured = report.rows
    .map((row) => ({ row, value: metricValue(row, metric) }))
    .filter((r): r is { row: ReportRow; value: number } => r.value !== null);
  const ranked = [...measured].sort((a, b) => b.value - a.value);
  const shown = ranked.slice(0, MAX_BARS);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description={`${formatDayKey(range.startDate)} to ${formatDayKey(range.endDate)} (${formatCount(range.days)} ${range.days === 1 ? "day" : "days"}), clinic time. Rescheduled appointments are counted once, at their new time.`}
        actions={
          <ExportButton
            path="reports/cross-clinic"
            query={exportQuery}
            label="Export CSV"
          />
        }
      />

      <Suspense
        fallback={<div className="h-56 animate-pulse rounded-2xl bg-muted" />}
      >
        <ReportFilters clinics={report.clinics} range={range} />
      </Suspense>

      <ul
        className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6"
        aria-label="Totals for this report"
      >
        <li>
          <StatTile
            label="Appointments"
            value={totals.total}
            icon={CalendarDays}
            hint={`${formatCount(totals.patients)} unique ${totals.patients === 1 ? "patient" : "patients"}`}
          />
        </li>
        <li>
          <StatTile
            label="Completed"
            value={totals.total ? formatPercent(totals.completionRate) : "-"}
            icon={CalendarCheck2}
            hint={`${formatCount(totals.completed)} visits`}
          />
        </li>
        <li>
          <StatTile
            label="Cancellation rate"
            value={totals.total ? formatPercent(totals.cancellationRate) : "-"}
            icon={CalendarX2}
            hint={`${formatCount(totals.cancelled)} cancelled`}
          />
        </li>
        <li>
          <StatTile
            label="No-show rate"
            value={totals.total ? formatPercent(totals.noShowRate) : "-"}
            icon={UserX}
            hint={`${formatCount(totals.noShow)} missed`}
          />
        </li>
        <li>
          <StatTile
            label="Revenue (paid)"
            value={formatMetric(totals.revenue, "money", currency)}
            icon={BadgeDollarSign}
            hint="Paid payments only"
          />
        </li>
        <li>
          <StatTile
            label="Average rating"
            value={
              totals.averageRating === null
                ? "-"
                : formatRating(totals.averageRating)
            }
            icon={Star}
            hint={
              totals.reviews
                ? `Out of 5, from ${formatCount(totals.reviews)} ${totals.reviews === 1 ? "review" : "reviews"}`
                : "No reviews yet"
            }
          />
        </li>
      </ul>

      <div className="grid gap-4 xl:grid-cols-2 xl:items-start">
        <Panel
          id="compare"
          className={groupBy === "month" ? "xl:col-span-2" : undefined}
          title={`${metric.label} by ${group.label.toLowerCase()}`}
          description={
            groupBy === "month"
              ? "Each month in the period."
              : `${metric.lowerIsBetter ? "Highest first (lower is better)." : "Highest first."}${ranked.length > MAX_BARS ? ` Top ${MAX_BARS} of ${formatCount(ranked.length)}; the table lists them all.` : ""}`
          }
        >
          {groupBy === "month" ? (
            <ColumnChart
              title={`${metric.label} per month`}
              unit={metric.unit}
              valueFormat={metric.style}
              currency={currency}
              data={report.rows.map((row) => ({
                key: row.key,
                label: formatMonthKeyShort(row.key),
                fullLabel: formatMonthKey(row.key),
                value: metricValue(row, metric) ?? 0,
              }))}
            />
          ) : shown.length && shown.some((r) => r.value > 0) ? (
            <BarList
              title={`${metric.label} by ${group.label.toLowerCase()}`}
              unit={metric.style === "count" ? metric.unit : ""}
              items={shown.map(({ row, value }) => ({
                key: row.key,
                label: row.label,
                detail: row.detail ?? undefined,
                value,
                valueText: fmt(value),
              }))}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              {metric.key === "averageRating"
                ? "No reviews in this period yet."
                : `No appointments for these ${group.plural} in this period yet.`}
            </p>
          )}
        </Panel>

        {/* Grouped by month, the comparison chart already is the monthly view. */}
        {groupBy !== "month" && (
          <Panel
            id="trend"
            title="Appointments per month"
            description="All chosen clinics together."
          >
            <ColumnChart
              title="Appointments per month"
              unit="appointments"
              data={report.trend.map((m) => ({
                key: m.month,
                label: formatMonthKeyShort(m.month),
                fullLabel: formatMonthKey(m.month),
                value: m.total,
                note: m.total
                  ? `${formatCount(m.cancelled)} cancelled (${formatPercent((m.cancelled / m.total) * 100)})`
                  : undefined,
              }))}
            />
          </Panel>
        )}
      </div>

      <section aria-labelledby="report-table" className="space-y-3">
        <div>
          <h2
            id="report-table"
            className="text-[1.375rem] font-semibold tracking-[-0.015em]"
          >
            By {group.label.toLowerCase()}
          </h2>
          <p className="text-sm text-muted-foreground">
            {formatCount(report.rows.length)}{" "}
            {report.rows.length === 1
              ? group.label.toLowerCase()
              : group.plural}
            . Rates are shares of all appointments in each row.
          </p>
        </div>
        <DataTable
          caption={`Report by ${group.label.toLowerCase()}`}
          rows={report.rows}
          rowKey={(row) => row.key}
          columns={[
            {
              key: "group",
              header: group.label,
              primary: true,
              cell: (row) => (
                <span className="block min-w-0">
                  <span className="block font-semibold break-words">
                    {rowLabel(row, groupBy)}
                  </span>
                  {row.detail && (
                    <span className="block font-mono text-xs font-normal text-muted-foreground">
                      {row.detail}
                    </span>
                  )}
                  {groupBy === "clinic" && row.isActive === false && (
                    <span className="mt-1 inline-block">
                      <StatusBadge status="cancelled">Inactive</StatusBadge>
                    </span>
                  )}
                </span>
              ),
            },
            {
              key: "total",
              header: "Appointments",
              align: "right",
              cell: (r) => (
                <span className="font-semibold tabular">
                  {formatCount(r.total)}
                </span>
              ),
            },
            {
              key: "completed",
              header: "Completed",
              align: "right",
              cell: (r) => (
                <span className="tabular">
                  {r.total ? formatPercent(r.completionRate) : "-"}
                </span>
              ),
            },
            {
              key: "cancelled",
              header: "Cancelled",
              align: "right",
              cell: (r) => (
                <span className="tabular">
                  {r.total ? formatPercent(r.cancellationRate) : "-"}
                </span>
              ),
            },
            {
              key: "noShow",
              header: "No-shows",
              align: "right",
              cell: (r) => (
                <span className="tabular">
                  {r.total ? formatPercent(r.noShowRate) : "-"}
                </span>
              ),
            },
            {
              key: "patients",
              header: "Patients",
              align: "right",
              cell: (r) => (
                <span className="tabular">{formatCount(r.patients)}</span>
              ),
            },
            {
              key: "revenue",
              header: "Revenue",
              align: "right",
              cell: (r) => (
                <span className="tabular whitespace-nowrap">
                  {formatMetric(r.revenue, "money", currency)}
                </span>
              ),
            },
            {
              key: "rating",
              header: "Rating",
              align: "right",
              cell: (r) => (
                <span className="tabular whitespace-nowrap">
                  {r.averageRating === null
                    ? "-"
                    : `${formatRating(r.averageRating)} (${formatCount(r.reviews)})`}
                </span>
              ),
            },
          ]}
          empty={
            <p className="rounded-xl border border-dashed bg-card p-6 text-center text-muted-foreground">
              No {group.plural} to show for this period.
            </p>
          }
        />
      </section>
    </div>
  );
}
