import { Suspense } from "react";
import Link from "next/link";
import { Banknote, CalendarDays, CalendarX2, CircleAlert, SearchX } from "lucide-react";
import { cn } from "cn";
import { DataTable, Pagination } from "@/components/admin/data-table";
import { DateRangeFilter } from "@/components/admin/date-range-filter";
import { ExportButton } from "@/components/admin/export-button";
import { TableToolbar } from "@/components/admin/table-toolbar";
import { VisitStatusBadge } from "@/components/appointments/visit-status-badge";
import { AppointmentDetails } from "@/components/clinic/appointments/appointment-details";
import { PaymentBadge } from "@/components/clinic/appointments/payment-badge";
import { PAYMENT_LABEL, REQUESTED_BY, SOURCE_LABEL, type AppointmentsResponse } from "@/components/clinic/appointments/types";
import { EmptyState, PageHeader } from "@/components/page-parts";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import type { Role } from "@/lib/types";
import { apiGet, listQuery } from "@/lib/backend/api";
import { formatCount, formatDayKey } from "@/lib/format";
import { formatDayIn, formatTimeIn } from "@/lib/format-zoned";
import { hrefWith, param, type SearchParams } from "@/lib/url-state";

// Appointments (C10): every booking at the clinic in a date range (clinic time), with a
// Cancellations view, filters in the URL, a detail panel with the next steps, and CSV export.
// Data: GET /clinic/appointments.

const KEYS = ["from", "to", "view", "status", "doctorId", "serviceId", "source", "payment", "type", "requestedBy", "search", "page"];
const addDays = (key: string, n: number) => {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Shared by /admin and /reception: `base` is the area's path, `role` the role that may open it. */
export async function AppointmentsView({ searchParams, base = "/admin", role = "clinic_admin" }: { searchParams: Promise<SearchParams>; base?: string; role?: Role }) {
  await requireRole(role);
  const PATH = `${base}/appointments`;
  const params = await searchParams;
  const cancellations = param(params, "view") === "cancellations";
  const unpaidOnly = !cancellations && param(params, "payment") === "unpaid";
  const result = await apiGet<AppointmentsResponse>(`clinic/appointments${listQuery({ ...params, limit: "25" }, [...KEYS, "limit"])}`);
  const exportQuery = listQuery(params, KEYS.filter((k) => k !== "page"));

  const tab = (label: string, active: boolean, href: string, Icon: typeof CalendarDays) => (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex h-12 items-center gap-2 rounded-full border px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-fine:h-10",
        active ? "border-2 border-primary bg-brand-soft text-primary" : "border-border-strong bg-card hover:bg-accent",
      )}
    >
      <Icon className="size-4" aria-hidden />
      {label}
    </Link>
  );

  if (!result.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title="Appointments" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load appointments</AlertTitle>
          <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const data = result.body.data;
  const { timezone, today } = data.range;
  const c = data.counts;
  const active = (c.pending ?? 0) + (c.confirmed ?? 0) + (c.arrived ?? 0) + (c.in_progress ?? 0);
  const filtered = KEYS.some((k) => !["from", "to", "view", "page"].includes(k) && param(params, k));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Appointments"
        description={`${formatDayKey(data.range.from)} to ${formatDayKey(data.range.to)}, clinic time. ${formatCount(active)} upcoming or in progress, ${formatCount(c.completed ?? 0)} completed, ${formatCount((c.cancelled ?? 0) + (c.no_show ?? 0))} cancelled or missed.`}
        actions={<ExportButton path="clinic/appointments/export" query={exportQuery} label="Export CSV" />}
      />

      <nav aria-label="View" className="flex flex-wrap gap-2">
        {tab("All appointments", !cancellations && !unpaidOnly, PATH, CalendarDays)}
        {tab("Awaiting payment", unpaidOnly, `${PATH}?payment=unpaid`, Banknote)}
        {tab("Cancellations and no-shows", cancellations, `${PATH}?view=cancellations`, CalendarX2)}
      </nav>

      <div className="space-y-3">
        <Suspense fallback={<div className="h-20 animate-pulse rounded-xl bg-muted" />}>
          <TableToolbar
            searchLabel="Search"
            searchPlaceholder="Patient name, Patient ID, phone or reference"
            filters={[
              { name: "doctorId", label: "Doctor", allLabel: "All doctors", options: data.filters.doctors.map((d) => ({ value: d.id, label: d.isActive ? d.name : `${d.name} (inactive)` })) },
              ...(cancellations
                ? [{ name: "requestedBy", label: "Cancelled by", allLabel: "Anyone", options: Object.entries(REQUESTED_BY).map(([value, label]) => ({ value, label })) }]
                : [
                    {
                      name: "status",
                      label: "Status",
                      allLabel: "Any status",
                      options: [
                        { value: "active", label: "Upcoming or in progress" },
                        { value: "pending", label: "Waiting to confirm" },
                        { value: "confirmed", label: "Confirmed" },
                        { value: "arrived", label: "Arrived" },
                        { value: "in_progress", label: "In consultation" },
                        { value: "completed", label: "Completed" },
                        { value: "cancelled", label: "Cancelled" },
                        { value: "no_show", label: "No-show" },
                      ],
                    },
                  ]),
              { name: "source", label: "Booked via", allLabel: "Any way", options: Object.entries(SOURCE_LABEL).map(([value, label]) => ({ value, label })) },
              { name: "payment", label: "Payment", allLabel: "Any payment", options: Object.entries(PAYMENT_LABEL).map(([value, label]) => ({ value, label })) },
            ]}
          />
        </Suspense>
        <Suspense fallback={<div className="h-12 animate-pulse rounded-xl bg-muted" />}>
          <DateRangeFilter
            from={data.range.from}
            to={data.range.to}
            idPrefix="appointments"
            presets={
              cancellations
                ? [
                    { label: "Last 30 days", from: addDays(today, -30), to: today },
                    { label: "Next 30 days", from: today, to: addDays(today, 30) },
                  ]
                : [
                    { label: "Today", from: today, to: today },
                    { label: "Next 7 days", from: today, to: addDays(today, 6) },
                    { label: "Last 7 days", from: addDays(today, -6), to: today },
                  ]
            }
          />
        </Suspense>
      </div>

      <DataTable
        caption={cancellations ? "Cancelled and missed appointments" : "Appointments"}
        rows={data.items}
        rowKey={(a) => a.id}
        columns={[
          {
            key: "when",
            header: "When",
            cell: (a) => (
              <span className="block whitespace-nowrap tabular">
                <span className="block font-semibold">{formatTimeIn(a.startsAt, timezone)}</span>
                <span className="block text-sm text-muted-foreground">{formatDayIn(a.startsAt, timezone)}</span>
              </span>
            ),
            hideOnMobile: true,
          },
          {
            key: "patient",
            header: "Patient",
            primary: true,
            cell: (a) => (
              <span className="block min-w-0">
                <span className="block font-semibold break-words">{a.patient?.name ?? "Unknown patient"}</span>
                <span className="block text-sm font-normal text-muted-foreground">
                  <span className="tabular md:hidden">
                    {formatDayIn(a.startsAt, timezone)} · {formatTimeIn(a.startsAt, timezone)}
                    {a.patient?.patientId ? " · " : ""}
                  </span>
                  {a.patient?.patientId && <span className="font-mono text-xs">{a.patient.patientId}</span>}
                </span>
              </span>
            ),
          },
          { key: "doctor", header: "Doctor", cell: (a) => a.doctor?.name ?? "-" },
          {
            key: "service",
            header: "Service",
            cell: (a) => (
              <span>
                {a.service?.name ?? "Consultation"}
                {a.consultationType === "online" && (
                  <span className="mt-0.5 block">
                    <StatusBadge status="video">Video</StatusBadge>
                  </span>
                )}
              </span>
            ),
          },
          cancellations
            ? {
                key: "why",
                header: "Reason",
                cell: (a) => (
                  <span className="block max-w-[28ch] text-sm break-words">
                    {a.cancellation?.reason ?? "-"}
                    {a.cancellation?.requestedBy && <span className="block text-muted-foreground">By the {REQUESTED_BY[a.cancellation.requestedBy].toLowerCase()}</span>}
                  </span>
                ),
              }
            : { key: "source", header: "Booked via", cell: (a) => <span className="text-sm">{SOURCE_LABEL[a.bookingSource]}</span> },
          { key: "status", header: "Status", cell: (a) => <VisitStatusBadge status={a.status} /> },
          { key: "payment", header: "Payment", cell: (a) => (a.payment ? <PaymentBadge payment={a.payment} className="items-end md:items-start" /> : "-") },
          { key: "view", header: "Details", align: "right", cell: (a) => <AppointmentDetails row={a} timezone={timezone} today={today} desk={base === "/reception"} /> },
        ]}
        empty={
          filtered ? (
            <EmptyState icon={SearchX} title="No appointments match. Try another search or clear the filters." />
          ) : (
            <EmptyState icon={cancellations ? CalendarX2 : CalendarDays} title={cancellations ? "No cancellations or no-shows in these dates." : "No appointments in these dates."} />
          )
        }
      />

      {data.pagination.total > data.pagination.limit && (
        <Pagination
          page={data.pagination.page}
          pages={data.pagination.pages}
          total={data.pagination.total}
          limit={data.pagination.limit}
          pageHref={(p) => hrefWith(PATH, params, { page: p > 1 ? p : null })}
        />
      )}
    </div>
  );
}
