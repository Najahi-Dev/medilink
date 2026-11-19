import type { Metadata } from "next";
import { BadgeDollarSign, CalendarCheck2, CalendarDays, CalendarX2, CircleAlert, Users, UserX } from "lucide-react";
import { DataTable } from "@/components/admin/data-table";
import { ExportButton } from "@/components/admin/export-button";
import { ColumnChart } from "@/components/charts/column-chart";
import { PageHeader, StatTile } from "@/components/page-parts";
import { DaySwitcher } from "@/components/reception/board-controls";
import { PrintButton } from "@/components/reception/print-button";
import { formatMetric, type Report, type ReportRow } from "@/components/super-admin/reports/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { formatCount, formatDayKeyLong, formatMinutes } from "@/lib/format";
import { param, type SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Daily report - MediLink" };

// Reception daily report (RC-7): one clinic-local day, totals, appointments by hour and by doctor,
// with CSV export and print. GET /clinic/reports?startDate=&endDate=&groupBy=doctor|hour.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

const PATH = "/reception/reports";
type DayReport = Omit<Report, "clinics" | "clinicIds">;

export default async function DailyReportPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole("reception");
  const asked = param(await searchParams, "date");
  const day = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : null;
  const q = (groupBy: string) => (day ? `?startDate=${day}&endDate=${day}&groupBy=${groupBy}` : `?groupBy=${groupBy}`);
  // Without a date, ask for "today" in clinic time: the report says what today is.
  const first = await apiGet<DayReport>(`clinic/reports${q("doctor")}`);
  const date = day ?? (first.ok ? first.body.data.range.today : null);
  const [byDoctor, byHour] = day
    ? await Promise.all([Promise.resolve(first), apiGet<DayReport>(`clinic/reports${q("hour")}`)])
    : date
      ? await Promise.all([apiGet<DayReport>(`clinic/reports?startDate=${date}&endDate=${date}&groupBy=doctor`), apiGet<DayReport>(`clinic/reports?startDate=${date}&endDate=${date}&groupBy=hour`)])
      : [first, first];

  if (!byDoctor.ok || !byHour.ok || !date) {
    const failed = !byDoctor.ok ? byDoctor : !byHour.ok ? byHour : null;
    return (
      <div className="space-y-6">
        <PageHeader title="Daily report" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load the report</AlertTitle>
          <AlertDescription>{(failed && !failed.ok && failed.body.message) || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const report = byDoctor.body.data;
  const { totals, currency } = report;
  const today = report.range.today;
  const hours = byHour.body.data.rows.filter((r) => (Number(r.key) >= 6 && Number(r.key) <= 21) || r.total > 0);
  const doctors = report.rows.filter((r) => r.total > 0);
  const money = (v: number) => formatMetric(v, "money", currency);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily report"
        description={<span className="tabular">{formatDayKeyLong(date)}, clinic time.</span>}
        actions={
          <>
            <ExportButton path="clinic/reports" query={`?startDate=${date}&endDate=${date}&groupBy=doctor&format=csv`} label="Export CSV" />
            <PrintButton label="Print report" />
          </>
        }
      />

      <div className="print:hidden">
        <DaySwitcher date={date} today={today} path={PATH} />
      </div>

      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6" aria-label="Totals for the day">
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

      <section aria-labelledby="by-hour" className="min-w-0 rounded-2xl border bg-card p-4 break-inside-avoid sm:p-6">
        <h2 id="by-hour" className="mb-5 text-base font-semibold">
          Appointments by hour
        </h2>
        {totals.total ? (
          <ColumnChart
            title="Appointments by hour"
            unit="appointments"
            firstColumnHeader="Hour"
            labelEvery={2}
            data={hours.map((r: ReportRow) => {
              const h = Number(r.key);
              return { key: r.key, label: formatMinutes(h * 60).replace(":00", ""), fullLabel: `${formatMinutes(h * 60)} to ${formatMinutes(((h + 1) % 24) * 60)}`, value: r.total };
            })}
          />
        ) : (
          <p className="text-sm text-muted-foreground">No appointments on this day.</p>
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
          empty={<p className="rounded-xl border border-dashed bg-card px-4 py-8 text-center text-muted-foreground">No appointments on this day.</p>}
        />
      </section>
    </div>
  );
}
