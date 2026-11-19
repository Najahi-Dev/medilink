import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Building2, CircleAlert, SearchX } from "lucide-react";
import { DataTable, Pagination } from "@/components/admin/data-table";
import { TableToolbar } from "@/components/admin/table-toolbar";
import { EmptyState, PageHeader } from "@/components/page-parts";
import { StatusBadge } from "@/components/status-badge";
import { AddClinicButton } from "@/components/super-admin/clinics/add-clinic-button";
import { ClinicActions } from "@/components/super-admin/clinics/clinic-actions";
import type { ClinicSummary } from "@/components/super-admin/clinics/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { apiGet, listQuery, type Paginated } from "@/lib/backend/api";
import { formatCount } from "@/lib/format";
import { hrefWith, param, sortFrom, type SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Clinics - MediLink" };

const PATH = "/super-admin/clinics";
type SummaryResponse = Paginated<ClinicSummary> & { filters: { cities: string[] } };

// Clinics / branches (S3): list with search, status and city filters, sorting and paging; add,
// edit, view, deactivate (type the name to confirm) and reactivate.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function ClinicsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole("super_admin");
  const params = await searchParams;
  const sort = sortFrom(params, { by: "name", order: "asc" });
  const result = await apiGet<SummaryResponse>(
    `clinics/summary${listQuery({ ...params, sortBy: sort.by, sortOrder: sort.order, limit: "20" }, ["page", "limit", "search", "status", "city", "sortBy", "sortOrder"])}`,
  );
  const filtered = Boolean(param(params, "search") || param(params, "status") || param(params, "city"));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clinics"
        description="Every MediLink branch. Deactivating a clinic stops bookings and staff access but keeps all records."
        actions={<AddClinicButton />}
      />

      {!result.ok ? (
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load the clinics</AlertTitle>
          <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      ) : (
        <>
          <Suspense fallback={<div className="h-20 animate-pulse rounded-xl bg-muted" />}>
            <TableToolbar
              searchLabel="Search clinics"
              searchPlaceholder="Name, code, city or address"
              filters={[
                {
                  name: "status",
                  label: "Status",
                  allLabel: "All statuses",
                  options: [
                    { value: "active", label: "Active" },
                    { value: "inactive", label: "Inactive" },
                  ],
                },
                {
                  name: "city",
                  label: "City",
                  allLabel: "All cities",
                  options: result.body.data.filters.cities.map((city) => ({ value: city, label: city })),
                },
              ]}
            />
          </Suspense>

          <DataTable
            caption="Clinics"
            rows={result.body.data.items}
            rowKey={(clinic) => clinic._id}
            sort={sort}
            sortHref={(by, order) => hrefWith(PATH, params, { sortBy: by, sortOrder: order, page: null })}
            columns={[
              {
                key: "name",
                header: "Clinic",
                sortKey: "name",
                primary: true,
                cell: (clinic) => (
                  <span className="block min-w-0">
                    <span className="block font-semibold">{clinic.name}</span>
                    {clinic.address && <span className="block text-sm font-normal break-words text-muted-foreground">{clinic.address}</span>}
                  </span>
                ),
              },
              { key: "code", header: "Code", sortKey: "code", cell: (clinic) => <span className="font-mono">{clinic.code}</span> },
              { key: "city", header: "City", sortKey: "city", cell: (clinic) => clinic.city || <span className="text-muted-foreground">-</span> },
              {
                key: "admin",
                header: "Clinic admin",
                cell: (clinic) =>
                  clinic.admins.length ? (
                    <span className="break-words">{clinic.admins.map((admin) => admin.name).join(", ")}</span>
                  ) : (
                    <StatusBadge status="pending">Not assigned</StatusBadge>
                  ),
              },
              { key: "doctors", header: "Doctors", align: "right", cell: (clinic) => <span className="tabular">{formatCount(clinic.doctorCount)}</span> },
              {
                key: "upcoming",
                header: "Upcoming",
                align: "right",
                cell: (clinic) => <span className="tabular">{formatCount(clinic.upcomingAppointments)}</span>,
              },
              {
                key: "status",
                header: "Status",
                cell: (clinic) => (
                  <StatusBadge status={clinic.isActive ? "confirmed" : "cancelled"}>{clinic.isActive ? "Active" : "Inactive"}</StatusBadge>
                ),
              },
            ]}
            actions={(clinic) => <ClinicActions clinic={clinic} />}
            empty={
              filtered ? (
                <EmptyState
                  icon={SearchX}
                  title="No clinics match these filters."
                  action={
                    <Link href={PATH} className={buttonVariants({ variant: "outline" })}>
                      Clear filters
                    </Link>
                  }
                />
              ) : (
                <EmptyState icon={Building2} title="No clinics yet. Add your first branch to start taking bookings." action={<AddClinicButton />} />
              )
            }
          />

          <Pagination
            page={result.body.data.pagination.page}
            pages={result.body.data.pagination.pages}
            total={result.body.data.pagination.total}
            limit={result.body.data.pagination.limit}
            pageHref={(page) => hrefWith(PATH, params, { page })}
          />
        </>
      )}
    </div>
  );
}
