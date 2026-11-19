import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { CircleAlert, SearchX, Users } from "lucide-react";
import { DataTable, Pagination } from "@/components/admin/data-table";
import { TableToolbar } from "@/components/admin/table-toolbar";
import { EmptyState, PageHeader } from "@/components/page-parts";
import { maskPhone, type ClinicRef } from "@/components/super-admin/clinic-admins/types";
import { RoleBadge, UserStatus } from "@/components/super-admin/users/user-badges";
import { UserDetails } from "@/components/super-admin/users/user-details";
import { UsersTabs } from "@/components/super-admin/users/users-tabs";
import { ROLE_NAME, ROLE_ORDER, type UserRow } from "@/components/super-admin/users/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { apiGet, listQuery, type Paginated } from "@/lib/backend/api";
import { formatDateTime } from "@/lib/format";
import { hrefWith, param, sortFrom, type SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Users & roles - MediLink" };
// Reads the session and the API on every request (blocking is expected); the role loading.tsx shows meanwhile.
export const instant = false;

const PATH = "/super-admin/users";
type ListResponse = Paginated<UserRow> & { filters: { clinics: ClinicRef[] } };

// Every account in the system (S5): search, role / status / clinic filters; the detail panel holds
// change role, reset password, sign out everywhere and deactivate / reactivate.
export default async function UsersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole("super_admin");
  const params = await searchParams;
  const sort = sortFrom(params, { by: "name", order: "asc" });
  const result = await apiGet<ListResponse>(
    `users${listQuery({ ...params, sortBy: sort.by, sortOrder: sort.order, limit: "20" }, ["page", "limit", "search", "role", "status", "clinicId", "sortBy", "sortOrder"])}`,
  );
  const clinics = result.ok ? result.body.data.filters.clinics : [];
  const filtered = Boolean(param(params, "search") || param(params, "role") || param(params, "status") || param(params, "clinicId"));

  return (
    <div className="space-y-6">
      <PageHeader title="Users & roles" description="Every account in MediLink: patients, clinic staff and super admins." />
      <UsersTabs current={PATH} />

      {!result.ok ? (
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load the users</AlertTitle>
          <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      ) : (
        <>
          <Suspense fallback={<div className="h-20 animate-pulse rounded-xl bg-muted" />}>
            <TableToolbar
              searchLabel="Search users"
              searchPlaceholder="Name, email, phone, NIC or Patient ID"
              filters={[
                {
                  name: "role",
                  label: "Role",
                  allLabel: "All roles",
                  options: ROLE_ORDER.map((role) => ({ value: role, label: ROLE_NAME[role] })),
                },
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
            caption="Users"
            rows={result.body.data.items}
            rowKey={(user) => user.id}
            sort={sort}
            sortHref={(by, order) => hrefWith(PATH, params, { sortBy: by, sortOrder: order, page: null })}
            columns={[
              {
                key: "name",
                header: "Name",
                sortKey: "name",
                primary: true,
                cell: (user) => (
                  <span className="block min-w-0">
                    <span className="block font-semibold">{user.name}</span>
                    <span className="block text-sm font-normal break-all text-muted-foreground">
                      {user.email ?? (user.patientId ? <span className="font-mono">{user.patientId}</span> : maskPhone(user.mobile))}
                    </span>
                  </span>
                ),
              },
              { key: "role", header: "Role", sortKey: "role", cell: (user) => <RoleBadge role={user.role} /> },
              {
                key: "clinic",
                header: "Clinic",
                cell: (user) =>
                  user.clinic ? (
                    <span className="break-words">
                      {user.clinic.name} <span className="font-mono text-xs text-muted-foreground">{user.clinic.code}</span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  ),
              },
              {
                key: "lastLogin",
                header: "Last sign-in",
                sortKey: "lastLoginAt",
                cell: (user) =>
                  user.lastLoginAt ? <span className="tabular">{formatDateTime(user.lastLoginAt)}</span> : <span className="text-muted-foreground">Never</span>,
              },
              { key: "status", header: "Status", cell: (user) => <UserStatus user={user} /> },
            ]}
            actions={(user) => <UserDetails row={user} clinics={clinics} />}
            empty={
              filtered ? (
                <EmptyState
                  icon={SearchX}
                  title="No users match these filters."
                  action={
                    <Link href={PATH} className={buttonVariants({ variant: "outline" })}>
                      Clear filters
                    </Link>
                  }
                />
              ) : (
                <EmptyState icon={Users} title="No accounts yet." />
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
