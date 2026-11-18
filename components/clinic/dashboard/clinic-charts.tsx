import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BarList } from "@/components/charts/bar-list";
import { ColumnChart } from "@/components/charts/column-chart";
import { formatCount, formatDayOfWeek, formatMinutes, formatMoneyIn, formatMonthKey, formatMonthKeyShort, formatPercent, formatRating } from "@/lib/format";

// Clinic dashboard charts (CA-9, C3): this month at a glance, appointments per month, busiest hours
// and days, doctor workload and service demand. Data: GET /clinic/overview (clinic time).

type Metrics = {
  key: string;
  label: string;
  total: number;
  completed: number;
  cancelled: number;
  noShow: number;
  cancellationRate: number;
  noShowRate: number;
  completionRate: number;
  revenue: number;
  averageRating: number | null;
  reviews: number;
  patients: number;
};

export type ClinicOverview = {
  timezone: string;
  today: string;
  currency: string;
  thisMonth: Metrics;
  lastMonth: Metrics;
  months: Metrics[];
  hours: { key: string; total: number }[];
  weekdays: { key: string; total: number }[];
  doctors30d: Metrics[];
  services90d: Metrics[];
};

function Panel({ id, title, description, action, children, className }: { id: string; title: string; description?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section aria-labelledby={id} className={`min-w-0 rounded-2xl border bg-card p-4 sm:p-6 ${className ?? ""}`}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 id={id} className="text-base font-semibold">
            {title}
          </h2>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

const compare = (now: number, before: number) => (now === before ? "Same as last month" : `${formatCount(before)} last month`);

export function ClinicCharts({ data }: { data: ClinicOverview }) {
  const m = data.thisMonth;
  const hours = data.hours.filter((h) => (Number(h.key) >= 6 && Number(h.key) <= 21) || h.total > 0);
  const busiestDoctors = data.doctors30d.filter((d) => d.total > 0).slice(0, 8);
  const topServices = data.services90d.filter((s) => s.total > 0).slice(0, 8);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-[1.375rem] font-semibold tracking-[-0.015em]">This month</h2>
          <p className="text-sm text-muted-foreground">{formatMonthKey(m.key)}, clinic time.</p>
        </div>
        <Link href="/admin/reports" className="inline-flex h-12 items-center gap-1.5 rounded-lg text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring pointer-fine:h-9">
          Open reports
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>

      <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
        {[
          ["Appointments", formatCount(m.total), compare(m.total, data.lastMonth.total)],
          ["Completed", m.total ? formatPercent(m.completionRate) : "-", `${formatCount(m.completed)} visits`],
          ["Cancellation rate", m.total ? formatPercent(m.cancellationRate) : "-", `${formatCount(m.cancelled)} cancelled`],
          ["No-show rate", m.total ? formatPercent(m.noShowRate) : "-", `${formatCount(m.noShow)} missed`],
          ["Revenue (paid)", formatMoneyIn(m.revenue, data.currency), `${formatMoneyIn(data.lastMonth.revenue, data.currency)} last month`],
          ["Average rating", m.averageRating === null ? "-" : formatRating(m.averageRating), m.reviews ? `From ${formatCount(m.reviews)} ${m.reviews === 1 ? "review" : "reviews"}` : "No reviews yet"],
        ].map(([label, value, hint]) => (
          <div key={label} className="flex flex-col rounded-xl border bg-card p-4">
            <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-2xl font-bold tracking-[-0.02em] tabular">{value}</dd>
            <dd className="mt-auto pt-1 text-xs text-muted-foreground">{hint}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel id="chart-months" title="Appointments per month" description="Last 12 months" className="xl:col-span-2">
          <ColumnChart
            title="Appointments per month, last 12 months"
            unit="appointments"
            data={data.months.map((row) => ({
              key: row.key,
              label: formatMonthKeyShort(row.key),
              fullLabel: formatMonthKey(row.key),
              value: row.total,
              note: row.total ? `${formatCount(row.cancelled)} cancelled (${formatPercent(row.cancellationRate)})` : undefined,
            }))}
          />
        </Panel>
        <Panel id="chart-doctors" title="Doctor workload" description="Appointments, last 30 days">
          {busiestDoctors.length ? (
            <BarList title="Appointments per doctor, last 30 days" unit="appointments" items={busiestDoctors.map((d) => ({ key: d.key, label: d.label, value: d.total }))} />
          ) : (
            <p className="text-sm text-muted-foreground">No appointments in the last 30 days.</p>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel id="chart-hours" title="Busiest times of day" description="Appointments by start time, last 90 days">
          <ColumnChart
            title="Appointments by time of day, last 90 days"
            unit="appointments"
            firstColumnHeader="Time"
            labelEvery={3}
            data={hours.map((h) => ({
              key: h.key,
              label: formatMinutes(Number(h.key) * 60).replace(":00", ""),
              fullLabel: `${formatMinutes(Number(h.key) * 60)} to ${formatMinutes(((Number(h.key) + 1) % 24) * 60)}`,
              value: h.total,
            }))}
          />
        </Panel>
        <Panel id="chart-weekdays" title="Busiest days" description="Appointments by day of the week, last 90 days">
          <ColumnChart
            title="Appointments by day of the week, last 90 days"
            unit="appointments"
            firstColumnHeader="Day"
            data={data.weekdays.map((d) => {
              const name = formatDayOfWeek(Number(d.key) % 7);
              return { key: d.key, label: name.slice(0, 3), fullLabel: name, value: d.total };
            })}
          />
        </Panel>
        <Panel id="chart-services" title="Most booked services" description="Last 90 days">
          {topServices.length ? (
            <BarList title="Most booked services, last 90 days" unit="appointments" items={topServices.map((s) => ({ key: s.key, label: s.label, value: s.total }))} />
          ) : (
            <p className="text-sm text-muted-foreground">No service bookings in the last 90 days.</p>
          )}
        </Panel>
      </div>
    </div>
  );
}
