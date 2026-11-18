import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, CalendarDays, CalendarX2, CircleAlert, ShieldAlert, TriangleAlert, UserPlus, Users } from "lucide-react";
import { DataTable } from "@/components/admin/data-table";
import { BarList } from "@/components/charts/bar-list";
import { ColumnChart } from "@/components/charts/column-chart";
import { PageHeader, StatTile } from "@/components/page-parts";
import { StatusBadge } from "@/components/status-badge";
import { actionLabel, type AuditRow } from "@/components/super-admin/audit/labels";
import { ROLE_NAME, ROLE_ORDER, type BackendRole } from "@/components/super-admin/users/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { formatCount, formatDateTime, formatMonthKey, formatMonthKeyShort, formatPercent } from "@/lib/format";

export const metadata: Metadata = { title: "Overview - MediLink" };

// Super admin dashboard (S2): headline numbers, 12-month trends, clinic performance, service
// demand and the latest audit events. Data: GET /reports/overview (months in clinic time).

type ClinicRow = {
  id: string; name: string; code: string; isActive: boolean; doctors: number;
  total: number; completed: number; cancelled: number; noShow: number; cancellationRate: number; noShowRate: number;
};
type Overview = {
  timezone: string;
  kpis: {
    activeClinics: number; inactiveClinics: number; activeUsers: number; activeByRole: Record<BackendRole, number>;
    appointmentsThisMonth: number; appointmentsLastMonth: number; cancelledThisMonth: number; cancellationRateThisMonth: number;
    newPatientsThisMonth: number; newPatientsLastMonth: number; securityAlerts7d: number; failedSignIns7d: number;
  };
  appointmentTrend: { month: string; total: number; cancelled: number }[];
  userGrowth: { month: string; total: number; patients: number }[];
  clinicPerformance: ClinicRow[];
  serviceDemand: { id: string; name: string; clinicCode: string | null; count: number }[];
  recentAudit: AuditRow[];
};

function Panel({ title, description, action, children, className }: { title: string; description?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  const id = `panel-${title.toLowerCase().replace(/[^a-z]+/g, "-")}`;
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

const comparison = (now: number, before: number) =>
  before === now ? "Same as last month" : `${formatCount(before)} last month`;

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function SuperAdminHome() {
  await requireRole("super_admin");
  const result = await apiGet<Overview>("reports/overview");

  if (!result.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title="System overview" description="Activity across all clinics." />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load the overview</AlertTitle>
          <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const data = result.body.data;
  const k = data.kpis;
  const staff = k.activeByRole.clinic_admin + k.activeByRole.doctor + k.activeByRole.receptionist;
  const busiest = data.clinicPerformance.filter((c) => c.total > 0).slice(0, 8);

  return (
    <div className="space-y-6">
      <PageHeader title="System overview" description="Activity across every clinic. Months follow clinic time." />

      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
        <li>
          <StatTile label="Active clinics" value={k.activeClinics} icon={Building2} hint={k.inactiveClinics ? `${formatCount(k.inactiveClinics)} inactive` : "All clinics active"} />
        </li>
        <li>
          <StatTile label="Active users" value={k.activeUsers} icon={Users} hint={`${formatCount(k.activeByRole.patient)} ${k.activeByRole.patient === 1 ? "patient" : "patients"} · ${formatCount(staff)} staff`} />
        </li>
        <li>
          <StatTile label="Appointments this month" value={k.appointmentsThisMonth} icon={CalendarDays} hint={comparison(k.appointmentsThisMonth, k.appointmentsLastMonth)} />
        </li>
        <li>
          <StatTile
            label="Cancellation rate"
            value={formatPercent(k.cancellationRateThisMonth)}
            icon={CalendarX2}
            hint={`${formatCount(k.cancelledThisMonth)} cancelled this month`}
          />
        </li>
        <li>
          <StatTile label="New patients this month" value={k.newPatientsThisMonth} icon={UserPlus} hint={comparison(k.newPatientsThisMonth, k.newPatientsLastMonth)} />
        </li>
        <li>
          <StatTile
            label="Security alerts (7 days)"
            value={k.securityAlerts7d}
            icon={ShieldAlert}
            hint={
              <Link href="/super-admin/audit-logs?flagged=true" className="font-medium text-primary underline-offset-4 hover:underline">
                {formatCount(k.failedSignIns7d)} failed sign-ins · review
              </Link>
            }
          />
        </li>
      </ul>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel title="Appointments per month" description="Last 12 months, all clinics" className="xl:col-span-2">
          <ColumnChart
            title="Appointments per month, last 12 months"
            unit="appointments"
            data={data.appointmentTrend.map((m) => ({
              key: m.month,
              label: formatMonthKeyShort(m.month),
              fullLabel: formatMonthKey(m.month),
              value: m.total,
              note: m.total ? `${formatCount(m.cancelled)} cancelled (${formatPercent((m.cancelled / m.total) * 100)})` : undefined,
            }))}
          />
        </Panel>
        <Panel title="Active users by role">
          <BarList
            title="Active users by role"
            unit="users"
            items={ROLE_ORDER.map((role) => ({ key: role, label: ROLE_NAME[role], value: k.activeByRole[role] }))}
          />
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel title="New accounts per month" description="Patients and staff, last 12 months" className="xl:col-span-2">
          <ColumnChart
            title="New accounts per month, last 12 months"
            unit="new accounts"
            data={data.userGrowth.map((m) => ({
              key: m.month,
              label: formatMonthKeyShort(m.month),
              fullLabel: formatMonthKey(m.month),
              value: m.total,
              note: m.total ? `${formatCount(m.patients)} ${m.patients === 1 ? "patient" : "patients"}, ${formatCount(m.total - m.patients)} staff` : undefined,
            }))}
          />
        </Panel>
        <Panel title="Most booked services" description="Last 90 days">
          {data.serviceDemand.length ? (
            <BarList
              title="Most booked services, last 90 days"
              unit="appointments"
              items={data.serviceDemand.map((s) => ({ key: s.id, label: s.name, detail: s.clinicCode ?? undefined, value: s.count }))}
            />
          ) : (
            <p className="text-sm text-muted-foreground">No service bookings in the last 90 days.</p>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel title="Appointments by clinic" description="Last 30 days">
          {busiest.length ? (
            <BarList title="Appointments by clinic, last 30 days" unit="appointments" items={busiest.map((c) => ({ key: c.id, label: c.name, detail: c.code, value: c.total }))} />
          ) : (
            <p className="text-sm text-muted-foreground">No appointments in the last 30 days.</p>
          )}
        </Panel>
        <Panel
          title="Recent activity"
          description="Latest audit log entries"
          className="xl:col-span-2"
          action={
            <Link href="/super-admin/audit-logs" className="inline-flex h-12 items-center gap-1.5 rounded-lg text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring pointer-fine:h-9">
              View audit log
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          }
        >
          {data.recentAudit.length ? (
            <ul className="divide-y">
              {data.recentAudit.map((row) => (
                <li key={row.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 first:pt-0 last:pb-0">
                  <span className="flex min-w-0 items-start gap-2">
                    {row.flagged || row.result === "failure" ? (
                      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-status-pend-fg" aria-label={row.result === "failure" ? "Failed" : "Flagged"} />
                    ) : (
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-border-strong" aria-hidden />
                    )}
                    <span className="min-w-0">
                      <span className="block font-medium">{actionLabel(row.action)}</span>
                      <span className="block text-sm break-words text-muted-foreground">
                        {row.actor?.name ?? row.subject?.name ?? "Not signed in"}
                        {row.clinic ? ` · ${row.clinic.name}` : ""}
                      </span>
                    </span>
                  </span>
                  <span className="pl-6 text-sm text-muted-foreground tabular sm:pl-0">{formatDateTime(row.createdAt)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Nothing has been logged yet.</p>
          )}
        </Panel>
      </div>

      <section aria-labelledby="clinic-perf" className="space-y-3">
        <div>
          <h2 id="clinic-perf" className="text-[1.375rem] font-semibold tracking-[-0.015em]">
            Clinic performance
          </h2>
          <p className="text-sm text-muted-foreground">Last 30 days. Busiest clinics first.</p>
        </div>
        <DataTable
          caption="Clinic performance, last 30 days"
          rows={data.clinicPerformance}
          rowKey={(c) => c.id}
          columns={[
            {
              key: "clinic",
              header: "Clinic",
              primary: true,
              cell: (c) => (
                <span className="block min-w-0">
                  <span className="block font-semibold">{c.name}</span>
                  <span className="block font-mono text-xs font-normal text-muted-foreground">{c.code}</span>
                </span>
              ),
            },
            { key: "status", header: "Status", cell: (c) => (c.isActive ? <StatusBadge status="confirmed">Active</StatusBadge> : <StatusBadge status="cancelled">Inactive</StatusBadge>) },
            { key: "doctors", header: "Doctors", align: "right", cell: (c) => <span className="tabular">{formatCount(c.doctors)}</span> },
            { key: "total", header: "Appointments", align: "right", cell: (c) => <span className="font-semibold tabular">{formatCount(c.total)}</span> },
            { key: "completed", header: "Completed", align: "right", cell: (c) => <span className="tabular">{formatCount(c.completed)}</span> },
            { key: "cancelled", header: "Cancelled", align: "right", cell: (c) => <span className="tabular">{c.total ? formatPercent(c.cancellationRate) : "-"}</span> },
            { key: "noshow", header: "No-shows", align: "right", cell: (c) => <span className="tabular">{c.total ? formatPercent(c.noShowRate) : "-"}</span> },
          ]}
          empty={<p className="p-6 text-center text-muted-foreground">No clinics yet.</p>}
        />
      </section>
    </div>
  );
}
