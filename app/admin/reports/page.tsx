import type { Metadata } from "next";
import { Suspense } from "react";
import { BadgeDollarSign, CalendarCheck2, CalendarDays, CalendarX2, CircleAlert, Star, UserX } from "lucide-react";
import { DataTable } from "@/components/admin/data-table";
import { ExportButton } from "@/components/admin/export-button";
import { BarList } from "@/components/charts/bar-list";
import { ColumnChart } from "@/components/charts/column-chart";
import { PageHeader, StatTile } from "@/components/page-parts";
import { ReportFilters } from "@/components/super-admin/reports/report-filters";
import { CLINIC_GROUPS, formatMetric, metricOf, metricValue, type GroupBy, type Report, type ReportRow } from "@/components/super-admin/reports/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet, listQuery } from "@/lib/backend/api";
import { formatCount, formatDayKey, formatDayOfWeek, formatMinutes, formatMonthKey, formatMonthKeyShort, formatPercent, formatRating } from "@/lib/format";
import { param, type SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Reports - MediLink" };

// Clinic reports (C13): this clinic only. Choose a period, a grouping (service, doctor, month, day,
// day of the week or time of day) and a measure; read the chart and table, download the CSV.
// Data: GET /clinic/reports (the cross-clinic engine limited to this clinic, clinic time).

const TIME: GroupBy[] = ["month", "day", "weekday", "hour"];
const dayShort = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** Full and short labels for a row key. */
function labels(groupBy: GroupBy, row: ReportRow) {
  if (groupBy === "month") return { full: formatMonthKey(row.key), short: formatMonthKeyShort(row.key) };
  if (groupBy === "day") return { full: formatDayKey(row.key), short: dayShort.format(new Date(`${row.key}T00:00:00Z`)) };
  if (groupBy === "weekday") {
    const name = formatDayOfWeek(Number(row.key) % 7); // ISO 1 = Monday ... 7 = Sunday
    return { full: name, short: name.slice(0, 3) };
  }
  if (groupBy === "hour") {
    const h = Number(row.key);
    return { full: `${formatMinutes(h * 60)} to ${formatMinutes(((h + 1) % 24) * 60)}`, short: formatMinutes(h * 60).replace(":00", "") };
  }
  return { full: row.label, short: row.label };
}

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function ClinicReportsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole("clinic_admin");
  const params = await searchParams;
  const query = listQuery(params, ["startDate", "endDate", "groupBy"]);
  const result = await apiGet<Omit<Report, "clinics" | "clinicIds">>(`clinic/reports${query}`);
  const metric = metricOf(param(params, "metric"));

  if (!result.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title="Reports" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load this report</AlertTitle>
          <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const report = result.body.data;
  const { totals, range, currency, groupBy } = report;
  const group = CLINIC_GROUPS.find((g) => g.value === groupBy) ?? CLINIC_GROUPS[0];
  const isTime = TIME.includes(groupBy);
  const fmt = (value: number | null) => formatMetric(value, metric.style, currency);
  // Hours: show the clinic day (6 AM to 9 PM) plus any hour that has bookings.
  const rows = groupBy === "hour" ? report.rows.filter((r) => (Number(r.key) >= 6 && Number(r.key) <= 21) || r.total > 0) : report.rows;
  const ranked = rows
    .map((row) => ({ row, value: metricValue(row, metric) }))
    .filter((r): r is { row: ReportRow; value: number } => r.value !== null)
    .sort((a, b) => b.value - a.value)
    .slice(0, 12);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description={`${formatDayKey(range.startDate)} to ${formatDayKey(range.endDate)} (${formatCount(range.days)} ${range.days === 1 ? "day" : "days"}), clinic time. Rescheduled appointments are counted once, at their new time.`}
        actions={<ExportButton path="clinic/reports" query={`${query ? `${query}&` : "?"}format=csv`} label="Export CSV" />}
      />

      <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}>
        <ReportFilters range={range} groups={CLINIC_GROUPS} defaultGroup="service" />
      </Suspense>

      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6" aria-label="Totals for this report">
        <li>
          <StatTile label="Appointments" value={totals.total} icon={CalendarDays} hint={`${formatCount(totals.patients)} unique ${totals.patients === 1 ? "patient" : "patients"}`} />
        </li>
        <li>
          <StatTile label="Completed" value={totals.total ? formatPercent(totals.completionRate) : "-"} icon={CalendarCheck2} hint={`${formatCount(totals.completed)} visits`} />
        </li>
        <li>
          <StatTile label="Cancellation rate" value={totals.total ? formatPercent(totals.cancellationRate) : "-"} icon={CalendarX2} hint={`${formatCount(totals.cancelled)} cancelled`} />
        </li>
        <li>
          <StatTile label="No-show rate" value={totals.total ? formatPercent(totals.noShowRate) : "-"} icon={UserX} hint={`${formatCount(totals.noShow)} missed`} />
        </li>
        <li>
          <StatTile label="Revenue (paid)" value={formatMetric(totals.revenue, "money", currency)} icon={BadgeDollarSign} hint="Paid payments only" />
        </li>
        <li>
          <StatTile
            label="Average rating"
            value={totals.averageRating === null ? "-" : formatRating(totals.averageRating)}
            icon={Star}
            hint={totals.reviews ? `Out of 5, from ${formatCount(totals.reviews)} ${totals.reviews === 1 ? "review" : "reviews"}` : "No reviews yet"}
          />
        </li>
      </ul>

      <section aria-labelledby="report-chart" className="min-w-0 rounded-2xl border bg-card p-4 sm:p-6">
        <div className="mb-5">
          <h2 id="report-chart" className="text-base font-semibold">
            {metric.label} by {group.label.toLowerCase()}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{isTime ? "In order, clinic time." : `${metric.lowerIsBetter ? "Highest first (lower is better)." : "Highest first."}${ranked.length === 12 && rows.length > 12 ? " Top 12; the table lists them all." : ""}`}</p>
        </div>
        {isTime ? (
          <ColumnChart
            title={`${metric.label} by ${group.label.toLowerCase()}`}
            unit={metric.unit}
            valueFormat={metric.style}
            currency={currency}
            firstColumnHeader={group.label}
            data={rows.map((row) => {
              const l = labels(groupBy, row);
              return { key: row.key, label: l.short, fullLabel: l.full, value: metricValue(row, metric) ?? 0 };
            })}
          />
        ) : ranked.some((r) => r.value > 0) ? (
          <BarList
            title={`${metric.label} by ${group.label.toLowerCase()}`}
            unit={metric.style === "count" ? metric.unit : ""}
            items={ranked.map(({ row, value }) => ({ key: row.key, label: row.label, value, valueText: fmt(value) }))}
          />
        ) : (
          <p className="text-sm text-muted-foreground">{metric.key === "averageRating" ? "No reviews in this period yet." : `No appointments for any ${group.label.toLowerCase()} in this period yet.`}</p>
        )}
      </section>

      <section aria-labelledby="report-table" className="space-y-3">
        <h2 id="report-table" className="text-[1.375rem] font-semibold tracking-[-0.015em]">
          By {group.label.toLowerCase()}
        </h2>
        <DataTable
          caption={`Report by ${group.label.toLowerCase()}`}
          rows={rows}
          rowKey={(row) => row.key}
          columns={[
            { key: "group", header: group.label, primary: true, cell: (row) => <span className="font-semibold break-words">{labels(groupBy, row).full}</span> },
            { key: "total", header: "Appointments", align: "right", cell: (r) => <span className="font-semibold tabular">{formatCount(r.total)}</span> },
            { key: "completed", header: "Completed", align: "right", cell: (r) => <span className="tabular">{r.total ? formatPercent(r.completionRate) : "-"}</span> },
            { key: "cancelled", header: "Cancelled", align: "right", cell: (r) => <span className="tabular">{r.total ? formatPercent(r.cancellationRate) : "-"}</span> },
            { key: "noShow", header: "No-shows", align: "right", cell: (r) => <span className="tabular">{r.total ? formatPercent(r.noShowRate) : "-"}</span> },
            { key: "patients", header: "Patients", align: "right", cell: (r) => <span className="tabular">{formatCount(r.patients)}</span> },
            { key: "revenue", header: "Revenue", align: "right", cell: (r) => <span className="tabular whitespace-nowrap">{formatMetric(r.revenue, "money", currency)}</span> },
            { key: "rating", header: "Rating", align: "right", cell: (r) => <span className="tabular whitespace-nowrap">{r.averageRating === null ? "-" : `${formatRating(r.averageRating)} (${formatCount(r.reviews)})`}</span> },
          ]}
          empty={<p className="rounded-xl border border-dashed bg-card p-6 text-center text-muted-foreground">Nothing to show for this period.</p>}
        />
      </section>
    </div>
  );
}
