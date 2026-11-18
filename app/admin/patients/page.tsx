import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, CircleAlert, SearchX, Users } from "lucide-react";
import { DataTable, Pagination } from "@/components/admin/data-table";
import { TableToolbar } from "@/components/admin/table-toolbar";
import type { PatientsResponse } from "@/components/clinic/patients/types";
import { EmptyState, PageHeader } from "@/components/page-parts";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet, listQuery } from "@/lib/backend/api";
import { formatCount } from "@/lib/format";
import { formatDayIn } from "@/lib/format-zoned";
import { hrefWith, param, type SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Patients - MediLink" };

// Patients (C6): everyone who booked at this clinic or was registered here. Contact details are
// masked in the list (UI rules §9) and shown in full on the patient's page. GET /clinic/patients.

const PATH = "/admin/patients";

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function PatientsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole("clinic_admin");
  const params = await searchParams;
  const result = await apiGet<PatientsResponse>(`clinic/patients${listQuery({ ...params, limit: "25" }, ["search", "status", "page", "limit"])}`);
  const filtered = Boolean(param(params, "search") || param(params, "status"));

  if (!result.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title="Patients" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load patients</AlertTitle>
          <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const data = result.body.data;
  const TZ = data.timezone;
  return (
    <div className="space-y-6">
      <PageHeader
        title="Patients"
        description={`${formatCount(data.counts.all)} ${data.counts.all === 1 ? "patient has" : "patients have"} booked or registered here${data.counts.inactive ? `, ${formatCount(data.counts.inactive)} deactivated` : ""}. Reception registers new patients.`}
      />

      <Suspense fallback={<div className="h-20 animate-pulse rounded-xl bg-muted" />}>
        <TableToolbar
          searchLabel="Search patients"
          searchPlaceholder="Name, Patient ID, phone, email or NIC"
          filters={[
            {
              name: "status",
              label: "Status",
              allLabel: "All patients",
              options: [
                { value: "active", label: "Active" },
                { value: "inactive", label: "Deactivated" },
              ],
            },
          ]}
        />
      </Suspense>

      <DataTable
        caption="Patients"
        rows={data.items}
        rowKey={(p) => p.id}
        columns={[
          {
            key: "patient",
            header: "Patient",
            primary: true,
            cell: (p) => (
              <Link href={`${PATH}/${p.id}`} className="group block min-w-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                <span className="block font-semibold break-words text-primary underline-offset-4 group-hover:underline">{p.name}</span>
                {p.patientId && <span className="block font-mono text-xs font-normal text-muted-foreground">{p.patientId}</span>}
              </Link>
            ),
          },
          { key: "phone", header: "Phone", cell: (p) => <span className="tabular whitespace-nowrap">{p.mobile ?? "-"}</span> },
          { key: "visits", header: "Visits", align: "right", cell: (p) => <span className="tabular">{formatCount(p.visits)}{p.missed ? <span className="block text-xs text-status-pend-fg">{formatCount(p.missed)} missed</span> : null}</span> },
          { key: "last", header: "Last visit", cell: (p) => <span className="text-sm whitespace-nowrap tabular">{p.lastVisit ? formatDayIn(p.lastVisit, TZ) : "-"}</span> },
          { key: "next", header: "Next visit", cell: (p) => <span className="text-sm whitespace-nowrap tabular">{p.nextVisit ? formatDayIn(p.nextVisit, TZ) : "-"}</span> },
          { key: "status", header: "Status", cell: (p) => (p.isActive ? <StatusBadge status="confirmed">Active</StatusBadge> : <StatusBadge status="cancelled">Deactivated</StatusBadge>) },
          {
            key: "open",
            header: "Open",
            align: "right",
            cell: (p) => (
              <Link
                href={`${PATH}/${p.id}`}
                aria-label={`Open ${p.name}`}
                className="inline-flex h-12 items-center gap-1 rounded-lg px-2 text-sm font-medium text-primary hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring pointer-fine:h-9"
              >
                Open
                <ChevronRight className="size-4" aria-hidden />
              </Link>
            ),
          },
        ]}
        empty={
          filtered ? (
            <EmptyState icon={SearchX} title="No patients match. Try another name, Patient ID or phone number." />
          ) : (
            <EmptyState icon={Users} title="No patients yet. They appear here once they book or reception registers them." />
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
