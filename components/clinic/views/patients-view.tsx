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
import type { Role } from "@/lib/types";
import { apiGet, listQuery } from "@/lib/backend/api";
import { formatCount } from "@/lib/format";
import { formatDayIn } from "@/lib/format-zoned";
import { hrefWith, param, type SearchParams } from "@/lib/url-state";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";
import { ShieldCheck, UserPlus } from "lucide-react";

type OtherClinicHit = { _id: string; name: string; patientId: string | null; mobile: string | null; linkedToClinic: boolean };

// Patients (C6): everyone who booked at this clinic or was registered here. Contact details are
// masked in the list (UI rules §9) and shown in full on the patient's page. GET /clinic/patients.


/** Shared by /admin and /reception: `base` is the area's path, `role` the role that may open it. */
export async function PatientsView({ searchParams, base = "/admin", role = "clinic_admin" }: { searchParams: Promise<SearchParams>; base?: string; role?: Role }) {
  await requireRole(role);
  const PATH = `${base}/patients`;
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
  const desk = role === "reception";
  const term = param(params, "search")?.trim() ?? "";
  // At the desk, a search with no match here also looks for an exact Patient ID, NIC, phone or
  // email at other MediLink clinics (details masked until the patient's identity is confirmed).
  const elsewhere =
    desk && term.length >= 2 && data.pagination.total === 0
      ? await apiGet<{ items: OtherClinicHit[] }>(`patients/search?search=${encodeURIComponent(term)}`).then((r) => (r.ok ? r.body.data.items.filter((p) => !p.linkedToClinic) : []))
      : [];
  return (
    <div className="space-y-6">
      <PageHeader
        title="Patients"
        description={
          desk
            ? "Search first: by name, Patient ID, phone, email or NIC. Register the patient only if they aren't found."
            : `${formatCount(data.counts.all)} ${data.counts.all === 1 ? "patient has" : "patients have"} booked or registered here${data.counts.inactive ? `, ${formatCount(data.counts.inactive)} deactivated` : ""}. Reception registers new patients.`
        }
        actions={
          desk ? (
            <Link href={`${base}/patients/new${term ? `?search=${encodeURIComponent(term)}` : ""}`} className={cn(buttonVariants({ variant: "outline" }), "w-full sm:w-auto")}>
              <UserPlus aria-hidden />
              Register patient
            </Link>
          ) : undefined
        }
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

      {elsewhere.length > 0 && (
        <section aria-labelledby="elsewhere" className="space-y-3 rounded-2xl border border-dashed border-border-strong bg-card p-4 sm:p-6">
          <h2 id="elsewhere" className="text-base font-semibold">
            Found at another MediLink clinic
          </h2>
          <p className="max-w-[65ch] text-sm text-muted-foreground">Confirm who they are with their NIC card and date of birth. Then you can see their details and book for them.</p>
          <ul className="divide-y">
            {elsewhere.map((p) => (
              <li key={p._id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <span className="min-w-0">
                  <span className="block font-semibold break-words">{p.name}</span>
                  <span className="block text-sm text-muted-foreground">
                    {p.patientId && <span className="font-mono text-xs">{p.patientId}</span>}
                    {p.mobile && <span className="tabular"> · {p.mobile}</span>}
                  </span>
                </span>
                <span className="flex flex-wrap gap-2">
                  <Link href={`${base}/patients/${p._id}/recovery`} className={buttonVariants({ variant: "outline" })}>
                    <ShieldCheck aria-hidden />
                    Confirm identity
                  </Link>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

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
            desk ? (
              <EmptyState
                icon={SearchX}
                title={elsewhere.length ? "No patient with that at this clinic yet." : "No patient found. Check the spelling, or register them."}
                action={
                  <Link href={`${base}/patients/new?search=${encodeURIComponent(term)}`} className={buttonVariants()}>
                    <UserPlus aria-hidden />
                    Register a new patient
                  </Link>
                }
              />
            ) : (
              <EmptyState icon={SearchX} title="No patients match. Try another name, Patient ID or phone number." />
            )
          ) : (
            <EmptyState icon={Users} title={desk ? "No patients yet. Register the first one." : "No patients yet. They appear here once they book or reception registers them."} />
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
