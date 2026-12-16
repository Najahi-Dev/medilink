import type { Metadata } from "next";
import { Suspense } from "react";
import { BadgeDollarSign, CalendarCheck2, CalendarDays, CalendarX2, CircleAlert, Users, UserX } from "lucide-react";
import { DataTable } from "@/components/admin/data-table";
import { ExportButton } from "@/components/admin/export-button";
import { ColumnChart } from "@/components/charts/column-chart";
import { PageHeader, StatTile } from "@/components/page-parts";
import { PrintButton } from "@/components/reception/print-button";
import { ReceptionReportRange } from "@/components/reception/report-range-filter";
import { formatMetric, type Report, type ReportRow } from "@/components/super-admin/reports/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { formatCount, formatDayKey, formatDayKeyLong, formatMinutes } from "@/lib/format";
import { param, type SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Reports - MediLink" };

// Reception report (RC-7): one clinic-local day or a specific date range, totals, appointments
// by hour (single day) or by day (date range), and by doctor, with CSV export and print.
// GET /clinic/reports?startDate=&endDate=&groupBy=doctor|hour|day.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const dayShort = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
type ClinicReport = Omit<Report, "clinics" | "clinicIds">;

export default async function ReceptionReportPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole("reception");
  const params = await searchParams;
  const legacyDate = param(params, "date");
  const askedStart = param(params, "startDate") ?? legacyDate;
  const askedEnd = param(params, "endDate") ?? legacyDate;
  const startParam = askedStart && ISO_DAY.test(askedStart) ? askedStart : null;
  const endParam = askedEnd && ISO_DAY.test(askedEnd) ? askedEnd : null;

  // Without explicit dates, ask for "today" in clinic time (the report says what today is).
  const endDate = endParam ?? startParam;
  const startDate = startParam ?? endDate;

  const first = await apiGet<ClinicReport>(
    startDate && endDate
      ? `clinic/reports?startDate=${startDate}&endDate=${endDate}&groupBy=doctor`
      : "clinic/reports?groupBy=doctor",
  );

  const resolvedStart = startDate ?? (first.ok ? first.body.data.range.today : null);
  const resolvedEnd = endDate ?? resolvedStart;
  const singleDay = Boolean(resolvedStart && resolvedEnd && resolvedStart === resolvedEnd);
  const chartGroup = singleDay ? "hour" : "day";

  const [byDoctor, byTime] =
    startDate && endDate
      ? await Promise.all([
          Promise.resolve(first),
          apiGet<ClinicReport>(`clinic/reports?startDate=${startDate}&endDate=${endDate}&groupBy=${chartGroup}`),
        ])
      : resolvedStart && resolvedEnd
        ? await Promise.all([
            apiGet<ClinicReport>(`clinic/reports?startDate=${resolvedStart}&endDate=${resolvedEnd}&groupBy=doctor`),
            apiGet<ClinicReport>(`clinic/reports?startDate=${resolvedStart}&endDate=${resolvedEnd}&groupBy=${chartGroup}`),
          ])
        : [first, first];

  if (!byDoctor.ok || !byTime.ok || !resolvedStart || !resolvedEnd) {
    const failed = !byDoctor.ok ? byDoctor : !byTime.ok ? byTime : null;
    return (
      <div className="space-y-6">
        <PageHeader title="Reports" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load the report</AlertTitle>
          <AlertDescription>{(failed && !failed.ok && failed.body.message) || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const report = byDoctor.body.data;
  const { totals, currency, range } = report;
  const timeRows = singleDay
    ? byTime.body.data.rows.filter((r) => (Number(r.key) >= 6 && Number(r.key) <= 21) || r.total > 0)
    : byTime.body.data.rows;
  const doctors = report.rows.filter((r) => r.total > 0);
  const money = (v: number) => formatMetric(v, "money", currency);
  const emptyText = singleDay ? "No appointments on this day." : "No appointments in this date range.";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description={
          <span className="tabular">
            {singleDay
              ? `${formatDayKeyLong(range.startDate)}, clinic time.`
              : `${formatDayKey(range.startDate)} to ${formatDayKey(range.endDate)} (${formatCount(range.days)} ${range.days === 1 ? "day" : "days"}), clinic time.`}
          </span>
        }
        actions={
          <>
            <ExportButton
              path="clinic/reports"
              query={`?startDate=${range.startDate}&endDate=${range.endDate}&groupBy=doctor&format=csv`}
              label="Export CSV"
            />
            <PrintButton label="Print report" />
          </>
        }
      />

      <div className="print:hidden">
        <Suspense fallback={<div className="h-32 animate-pulse rounded-2xl bg-muted" />}>
          <ReceptionReportRange range={range} />
        </Suspense>
      </div>

      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6" aria-label="Totals for this report">
        <li>
          <StatTile label="Appointments" value={totals.total} icon={CalendarDays} />
        </li>
        <li>
          <StatTile label="Completed" value={totals.completed} icon={CalendarCheck2} />
        </li>
        <li>
          <StatTile label="Cancelled" value={totals.cancelled} icon={CalendarX2} />
        </li>
        <li>
          <StatTile label="No-shows" value={totals.noShow} icon={UserX} />
        </li>
        <li>
          <StatTile label="Patients" value={totals.patients} icon={Users} hint="Different people" />
        </li>
        <li>
          <StatTile label="Payments taken" value={money(totals.revenue)} icon={BadgeDollarSign} hint="Paid only" />
        </li>
      </ul>

      <section aria-labelledby="by-time" className="min-w-0 rounded-2xl border bg-card p-4 break-inside-avoid sm:p-6">
        <h2 id="by-time" className="mb-5 text-base font-semibold">
          {singleDay ? "Appointments by hour" : "Appointments by day"}
        </h2>
        {totals.total ? (
          <ColumnChart
            title={singleDay ? "Appointments by hour" : "Appointments by day"}
            unit="appointments"
            firstColumnHeader={singleDay ? "Hour" : "Day"}
            labelEvery={singleDay ? 2 : timeRows.length > 14 ? Math.ceil(timeRows.length / 10) : 1}
            data={timeRows.map((r: ReportRow) => {
              if (singleDay) {
                const h = Number(r.key);
                return {
                  key: r.key,
                  label: formatMinutes(h * 60).replace(":00", ""),
                  fullLabel: `${formatMinutes(h * 60)} to ${formatMinutes(((h + 1) % 24) * 60)}`,
                  value: r.total,
                };
              }
              return {
                key: r.key,
                label: dayShort.format(new Date(`${r.key}T00:00:00Z`)),
                fullLabel: formatDayKey(r.key),
                value: r.total,
              };
            })}
          />
        ) : (
          <p className="text-sm text-muted-foreground">{emptyText}</p>
        )}
      </section>

      <section aria-labelledby="by-doctor" className="space-y-3">
        <h2 id="by-doctor" className="text-[1.375rem] font-semibold tracking-[-0.015em]">
          By doctor
        </h2>
        <DataTable
          caption="Appointments by doctor"
          rows={doctors}
          rowKey={(r) => r.key}
          columns={[
            { key: "doctor", header: "Doctor", primary: true, cell: (r) => <span className="font-semibold break-words">{r.label}</span> },
            { key: "total", header: "Booked", align: "right", cell: (r) => <span className="tabular">{formatCount(r.total)}</span> },
            { key: "completed", header: "Completed", align: "right", cell: (r) => <span className="tabular">{formatCount(r.completed)}</span> },
            { key: "cancelled", header: "Cancelled", align: "right", cell: (r) => <span className="tabular">{formatCount(r.cancelled)}</span> },
            { key: "noShow", header: "No-shows", align: "right", cell: (r) => <span className="tabular">{formatCount(r.noShow)}</span> },
            { key: "revenue", header: "Paid", align: "right", cell: (r) => <span className="tabular">{money(r.revenue)}</span> },
          ]}
          empty={<p className="rounded-xl border border-dashed bg-card px-4 py-8 text-center text-muted-foreground">{emptyText}</p>}
        />
      </section>
    </div>
  );
}
