import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, CircleAlert, SearchX, UserCog } from "lucide-react";
import { DataTable } from "@/components/admin/data-table";
import { TableToolbar } from "@/components/admin/table-toolbar";
import { AddReceptionButton, ReceptionRowActions } from "@/components/clinic/staff/reception-actions";
import { AccountStateBadge } from "@/components/clinic/staff/staff-badges";
import { STAFF_ROLE, type StaffResponse } from "@/components/clinic/staff/types";
import { EmptyState, PageHeader } from "@/components/page-parts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet, listQuery } from "@/lib/backend/api";
import { formatCount, formatDateTime } from "@/lib/format";
import { param, type SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Reception and clinic staff - MediLink" };

// Reception staff (C5) and everyone at the clinic (C14 users). Reception accounts are managed here;
// doctors open their own page; clinic admins are managed by a MediLink super admin.
// Data: GET /clinic/staff. Role, status and search filters live in the URL (role defaults to reception).

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function StaffPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole("clinic_admin");
  const params = await searchParams;
  const role = param(params, "role") ?? "receptionist";
  const result = await apiGet<StaffResponse>(`clinic/staff${listQuery({ ...params, role }, ["search", "status", "role"])}`);
  const filtered = Boolean(param(params, "search") || param(params, "status"));

  if (!result.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title="Reception and clinic staff" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load your staff</AlertTitle>
          <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const data = result.body.data;
  const c = data.counts;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reception and clinic staff"
        description={`${formatCount(c.receptionist)} reception, ${formatCount(c.doctor)} ${c.doctor === 1 ? "doctor" : "doctors"} and ${formatCount(c.clinic_admin)} clinic ${c.clinic_admin === 1 ? "admin" : "admins"} active.`}
        actions={<AddReceptionButton />}
      />

      <Suspense fallback={<div className="h-20 animate-pulse rounded-xl bg-muted" />}>
        <TableToolbar
          searchLabel="Search staff"
          searchPlaceholder="Name, email or phone"
          filters={[
            {
              name: "role",
              label: "Role",
              allLabel: "Reception",
              options: [
                { value: "all", label: "Everyone at the clinic" },
                { value: "doctor", label: "Doctors" },
                { value: "clinic_admin", label: "Clinic admins" },
              ],
            },
            {
              name: "status",
              label: "Status",
              allLabel: "Any status",
              options: [
                { value: "active", label: "Active" },
                { value: "inactive", label: "Inactive" },
              ],
            },
          ]}
        />
      </Suspense>

      <DataTable
        caption={role === "receptionist" ? "Reception staff" : "Clinic staff"}
        rows={data.items}
        rowKey={(p) => p.id}
        columns={[
          {
            key: "person",
            header: "Name",
            primary: true,
            cell: (p) => (
              <span className="block min-w-0">
                <span className="block font-semibold break-words">
                  {p.name}
                  {p.isSelf && <span className="font-normal text-muted-foreground"> (you)</span>}
                </span>
                <span className="block text-sm font-normal [overflow-wrap:anywhere] text-muted-foreground">{p.email}</span>
              </span>
            ),
          },
          ...(role === "receptionist" ? [] : [{ key: "role", header: "Role", cell: (p: (typeof data.items)[number]) => STAFF_ROLE[p.role] }]),
          { key: "phone", header: "Phone", cell: (p) => (p.mobile ? <span className="tabular whitespace-nowrap">{p.mobile}</span> : <span className="text-muted-foreground">-</span>) },
          {
            key: "signin",
            header: "Last sign-in",
            cell: (p) => <span className="text-sm whitespace-nowrap text-muted-foreground tabular">{p.lastLoginAt ? formatDateTime(p.lastLoginAt) : "Never"}</span>,
          },
          { key: "status", header: "Status", cell: (p) => <AccountStateBadge state={p.state} /> },
          {
            key: "actions",
            header: "Actions",
            align: "right",
            cell: (p) =>
              p.role === "receptionist" ? (
                <ReceptionRowActions person={p} />
              ) : p.role === "doctor" && p.doctorId ? (
                <Link
                  href={`/admin/doctors/${p.doctorId}`}
                  className="inline-flex h-12 items-center gap-1 rounded-lg px-2 text-sm font-medium text-primary hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring pointer-fine:h-9"
                  aria-label={`Open ${p.name}`}
                >
                  Open doctor
                  <ChevronRight className="size-4" aria-hidden />
                </Link>
              ) : (
                <span className="text-sm text-muted-foreground">{p.isSelf ? "Your account: see Profile" : "Managed by a super admin"}</span>
              ),
          },
        ]}
        empty={
          filtered ? (
            <EmptyState icon={SearchX} title="Nobody matches. Try another name or change the filters." />
          ) : (
            <EmptyState icon={UserCog} title="No reception staff yet. Add the first front-desk account." action={<AddReceptionButton />} />
          )
        }
      />
    </div>
  );
}
