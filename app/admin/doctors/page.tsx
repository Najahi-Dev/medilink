import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, CircleAlert, SearchX, Stethoscope } from "lucide-react";
import { DataTable } from "@/components/admin/data-table";
import { TableToolbar } from "@/components/admin/table-toolbar";
import { AddDoctorButton } from "@/components/clinic/staff/doctor-actions";
import { AccountStateBadge } from "@/components/clinic/staff/staff-badges";
import type { DoctorsResponse } from "@/components/clinic/staff/types";
import { EmptyState, PageHeader } from "@/components/page-parts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet, listQuery } from "@/lib/backend/api";
import { formatCount, formatDateTime } from "@/lib/format";
import { param, type SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Doctors - MediLink" };

// Doctors (C4): everyone who sees patients at this clinic. Add a doctor here; open one to edit,
// reset their password, sign them out or deactivate them. Data: GET /clinic/doctors.

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function DoctorsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole("clinic_admin");
  const params = await searchParams;
  const result = await apiGet<DoctorsResponse>(`clinic/doctors${listQuery(params, ["search", "status"])}`);
  const filtered = Boolean(param(params, "search") || param(params, "status"));

  if (!result.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title="Doctors" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load your doctors</AlertTitle>
          <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const data = result.body.data;
  const add = <AddDoctorButton specializations={data.specializations} services={data.services} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Doctors"
        description={`${formatCount(data.counts.active)} active${data.counts.inactive ? `, ${formatCount(data.counts.inactive)} inactive` : ""}. Open a doctor to edit their details or account.`}
        actions={add}
      />

      <Suspense fallback={<div className="h-20 animate-pulse rounded-xl bg-muted" />}>
        <TableToolbar
          searchLabel="Search doctors"
          searchPlaceholder="Name, email or specialty"
          filters={[
            {
              name: "status",
              label: "Status",
              allLabel: "All doctors",
              options: [
                { value: "active", label: "Active" },
                { value: "inactive", label: "Inactive" },
              ],
            },
          ]}
        />
      </Suspense>

      <DataTable
        caption="Doctors"
        rows={data.items}
        rowKey={(d) => d.id}
        columns={[
          {
            key: "doctor",
            header: "Doctor",
            primary: true,
            cell: (d) => (
              <Link href={`/admin/doctors/${d.id}`} className="group block min-w-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                <span className="block font-semibold break-words text-primary underline-offset-4 group-hover:underline">{d.name}</span>
                <span className="block text-sm font-normal [overflow-wrap:anywhere] text-muted-foreground">{d.email}</span>
              </Link>
            ),
          },
          {
            key: "specialty",
            header: "Specialty",
            cell: (d) => (d.specializations.length ? d.specializations.map((s) => s.name).join(", ") : <span className="text-muted-foreground">-</span>),
          },
          {
            key: "services",
            header: "Services",
            cell: (d) =>
              d.offersAllServices ? (
                "Every service"
              ) : (
                <span className="block max-w-[24ch] text-sm break-words">{d.services.map((s) => s.name).join(", ")}</span>
              ),
          },
          { key: "upcoming", header: "Upcoming", align: "right", cell: (d) => <span className="font-semibold tabular">{formatCount(d.upcomingAppointments)}</span> },
          {
            key: "signin",
            header: "Last sign-in",
            cell: (d) => <span className="text-sm whitespace-nowrap text-muted-foreground tabular">{d.lastLoginAt ? formatDateTime(d.lastLoginAt) : "Never"}</span>,
          },
          { key: "status", header: "Status", cell: (d) => <AccountStateBadge state={d.state} /> },
          {
            key: "open",
            header: "Open",
            align: "right",
            cell: (d) => (
              <Link
                href={`/admin/doctors/${d.id}`}
                className="inline-flex h-12 items-center gap-1 rounded-lg px-2 text-sm font-medium text-primary hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring pointer-fine:h-9"
                aria-label={`Open ${d.name}`}
              >
                Open
                <ChevronRight className="size-4" aria-hidden />
              </Link>
            ),
          },
        ]}
        empty={
          filtered ? (
            <EmptyState icon={SearchX} title="No doctors match. Try another name or show all doctors." />
          ) : (
            <EmptyState icon={Stethoscope} title="No doctors yet. Add the first one, then set their schedule." action={add} />
          )
        }
      />
    </div>
  );
}
