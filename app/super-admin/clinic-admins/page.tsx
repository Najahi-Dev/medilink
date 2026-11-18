import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { CircleAlert, SearchX, UserCog } from "lucide-react";
import { DataTable, Pagination } from "@/components/admin/data-table";
import { TableToolbar } from "@/components/admin/table-toolbar";
import { EmptyState, PageHeader } from "@/components/page-parts";
import { StatusBadge } from "@/components/status-badge";
import { AddClinicAdminButton } from "@/components/super-admin/clinic-admins/add-clinic-admin-button";
import { ClinicAdminActions } from "@/components/super-admin/clinic-admins/clinic-admin-actions";
import { maskPhone, type ClinicAdminRow, type ClinicRef } from "@/components/super-admin/clinic-admins/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { apiGet, listQuery, type Paginated } from "@/lib/backend/api";
import { formatDateTime } from "@/lib/format";
import { hrefWith, param, sortFrom, type SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Clinic admins - MediLink" };

const PATH = "/super-admin/clinic-admins";
type ListResponse = Paginated<ClinicAdminRow> & { filters: { clinics: ClinicRef[] } };

// Clinic admin accounts (S4): list with clinic and last sign-in; create (temporary password
// emailed), reassign clinic, reset password, deactivate / reactivate.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function ClinicAdminsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole("super_admin");
  const params = await searchParams;
  const sort = sortFrom(params, { by: "name", order: "asc" });
  const result = await apiGet<ListResponse>(
    `clinic-admins${listQuery({ ...params, sortBy: sort.by, sortOrder: sort.order, limit: "20" }, ["page", "limit", "search", "status", "clinicId", "sortBy", "sortOrder"])}`,
  );
  const clinics = result.ok ? result.body.data.filters.clinics : [];
  const filtered = Boolean(param(params, "search") || param(params, "status") || param(params, "clinicId"));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clinic admins"
        description="Each clinic admin manages one clinic's doctors, reception staff, services and schedules."
        actions={<AddClinicAdminButton clinics={clinics} />}
      />

      {!result.ok ? (
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load the clinic admins</AlertTitle>
          <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      ) : (
        <>
          <Suspense fallback={<div className="h-20 animate-pulse rounded-xl bg-muted" />}>
            <TableToolbar
              searchLabel="Search clinic admins"
              searchPlaceholder="Name, email or phone"
              filters={[
                {
                  name: "clinicId",
                  label: "Clinic",
                  allLabel: "All clinics",
                  options: clinics.map((clinic) => ({ value: clinic.id, label: `${clinic.name} (${clinic.code})` })),
                },
                {
                  name: "status",
                  label: "Status",
                  allLabel: "All statuses",
                  options: [
                    { value: "active", label: "Active" },
                    { value: "inactive", label: "Inactive" },
                  ],
                },
              ]}
            />
          </Suspense>

          <DataTable
            caption="Clinic admins"
            rows={result.body.data.items}
            rowKey={(admin) => admin.id}
            sort={sort}
            sortHref={(by, order) => hrefWith(PATH, params, { sortBy: by, sortOrder: order, page: null })}
            columns={[
              {
                key: "name",
                header: "Name",
                sortKey: "name",
                primary: true,
                cell: (admin) => (
                  <span className="block min-w-0">
                    <span className="block font-semibold">{admin.name}</span>
                    <span className="block text-sm font-normal break-all text-muted-foreground">{admin.email}</span>
                  </span>
                ),
              },
              {
                key: "clinic",
                header: "Clinic",
                cell: (admin) =>
                  admin.clinic ? (
                    <span className="break-words">
                      {admin.clinic.name} <span className="font-mono text-xs text-muted-foreground">{admin.clinic.code}</span>
                    </span>
                  ) : (
                    <StatusBadge status="pending">No clinic</StatusBadge>
                  ),
              },
              { key: "phone", header: "Phone", cell: (admin) => <span className="tabular">{maskPhone(admin.mobile) ?? "-"}</span> },
              {
                key: "lastLogin",
                header: "Last sign-in",
                sortKey: "lastLoginAt",
                cell: (admin) =>
                  admin.lastLoginAt ? <span className="tabular">{formatDateTime(admin.lastLoginAt)}</span> : <span className="text-muted-foreground">Never</span>,
              },
              {
                key: "status",
                header: "Status",
                cell: (admin) =>
                  !admin.isActive ? (
                    <StatusBadge status="cancelled">Inactive</StatusBadge>
                  ) : admin.mustChangePassword ? (
                    <StatusBadge status="pending">Awaiting first sign-in</StatusBadge>
                  ) : (
                    <StatusBadge status="confirmed">Active</StatusBadge>
                  ),
              },
            ]}
            actions={(admin) => <ClinicAdminActions admin={admin} clinics={clinics} />}
            empty={
              filtered ? (
                <EmptyState
                  icon={SearchX}
                  title="No clinic admins match these filters."
                  action={
                    <Link href={PATH} className={buttonVariants({ variant: "outline" })}>
                      Clear filters
                    </Link>
                  }
                />
              ) : (
                <EmptyState icon={UserCog} title="No clinic admins yet. Add one for each clinic." action={<AddClinicAdminButton clinics={clinics} />} />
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
