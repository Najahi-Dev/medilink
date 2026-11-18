import type { Metadata } from "next";
import { Suspense } from "react";
import { Building2, CircleAlert, HeartPulse, SearchX, Video } from "lucide-react";
import { DataTable } from "@/components/admin/data-table";
import { TableToolbar } from "@/components/admin/table-toolbar";
import { AddServiceButton, ServiceRowActions } from "@/components/clinic/services/service-actions";
import { VISIT_LABEL, type ServicesResponse } from "@/components/clinic/services/types";
import { EmptyState, PageHeader } from "@/components/page-parts";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet, listQuery } from "@/lib/backend/api";
import { formatCount, formatMoneyIn } from "@/lib/format";
import { formatDuration } from "@/lib/format-duration";
import { param, type SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Services - MediLink" };

// Services (C7): what patients can book at this clinic, its length, fee, visit types and doctors.
// Data: GET /clinic/services. Search and the status filter live in the URL.

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function ServicesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole("clinic_admin");
  const params = await searchParams;
  const result = await apiGet<ServicesResponse>(`clinic/services${listQuery(params, ["search", "status"])}`);
  const filtered = Boolean(param(params, "search") || param(params, "status"));

  if (!result.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title="Services" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load your services</AlertTitle>
          <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const data = result.body.data;
  const { currency } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Services"
        description={`${formatCount(data.counts.active)} active${data.counts.inactive ? `, ${formatCount(data.counts.inactive)} inactive` : ""}. Patients book these with the doctors who offer them.`}
        actions={<AddServiceButton doctors={data.doctors} currency={currency} />}
      />

      <Suspense fallback={<div className="h-20 animate-pulse rounded-xl bg-muted" />}>
        <TableToolbar
          searchLabel="Search services"
          searchPlaceholder="Service name"
          filters={[
            {
              name: "status",
              label: "Status",
              allLabel: "All services",
              options: [
                { value: "active", label: "Active" },
                { value: "inactive", label: "Inactive" },
              ],
            },
          ]}
        />
      </Suspense>

      <DataTable
        caption="Services"
        rows={data.items}
        rowKey={(s) => s.id}
        columns={[
          {
            key: "service",
            header: "Service",
            primary: true,
            cell: (s) => (
              <span className="block min-w-0">
                <span className={`block font-semibold break-words ${s.isActive ? "" : "text-muted-foreground"}`}>{s.name}</span>
                {s.description && <span className="line-clamp-2 block max-w-[40ch] text-sm font-normal text-muted-foreground">{s.description}</span>}
              </span>
            ),
          },
          { key: "length", header: "Length", cell: (s) => <span className="tabular whitespace-nowrap">{formatDuration(s.durationMinutes)}</span> },
          { key: "fee", header: "Fee", align: "right", cell: (s) => <span className="font-medium tabular whitespace-nowrap">{s.price ? formatMoneyIn(s.price, currency) : "Free"}</span> },
          {
            key: "types",
            header: "Visit types",
            cell: (s) => (
              <span className="flex flex-wrap gap-1">
                {s.consultationTypes.map((t) =>
                  t === "online" ? (
                    <StatusBadge key={t} status="video">
                      {VISIT_LABEL[t]}
                    </StatusBadge>
                  ) : (
                    <span key={t} className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-[0.02em]">
                      <Building2 className="size-3.5" aria-hidden />
                      {VISIT_LABEL[t]}
                    </span>
                  ),
                )}
              </span>
            ),
          },
          {
            key: "doctors",
            header: "Doctors",
            cell: (s) =>
              s.doctors.length ? (
                <span className="block max-w-[28ch] text-sm break-words">{s.doctors.map((d) => d.name).join(", ")}</span>
              ) : (
                <span className="text-sm whitespace-nowrap text-status-pend-fg">No doctor yet</span>
              ),
          },
          {
            key: "bookings",
            header: "Bookings",
            align: "right",
            cell: (s) => (
              <span className="block text-sm whitespace-nowrap">
                <span className="font-semibold tabular">{formatCount(s.upcomingAppointments)}</span> upcoming
                <span className="block text-muted-foreground tabular">{formatCount(s.bookings30d)} in 30 days</span>
              </span>
            ),
          },
          {
            key: "status",
            header: "Status",
            cell: (s) => (s.isActive ? <StatusBadge status="confirmed">Active</StatusBadge> : <StatusBadge status="cancelled">Inactive</StatusBadge>),
          },
          { key: "actions", header: "Actions", align: "right", cell: (s) => <ServiceRowActions service={s} doctors={data.doctors} currency={currency} /> },
        ]}
        empty={
          filtered ? (
            <EmptyState icon={SearchX} title="No services match. Try another name or show all services." />
          ) : (
            <EmptyState icon={HeartPulse} title="No services yet. Add the first one so patients can book." action={<AddServiceButton doctors={data.doctors} currency={currency} />} />
          )
        }
      />

      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <Video className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
        Video visits also need the doctor to offer video consultations in their profile (Doctors, CA-3).
      </p>
    </div>
  );
}
