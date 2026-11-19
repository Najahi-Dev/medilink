import type { Metadata } from "next";
import { Suspense } from "react";
import { CircleAlert, SearchX } from "lucide-react";
import { Pagination } from "@/components/admin/data-table";
import { EmptyState, PageHeader } from "@/components/page-parts";
import { DoctorCard } from "@/components/patient/doctor-card";
import { DoctorFilters } from "@/components/patient/doctor-filters";
import type { DoctorSearch } from "@/components/patient/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet, listQuery } from "@/lib/backend/api";
import { formatCount } from "@/lib/format";
import { hrefWith, type SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Find a doctor - MediLink" };

// Find a doctor (PT-2, P5): every active doctor at every active clinic, searchable and filterable,
// soonest free time first, with a quick-book strip on each card. GET /patient/doctors.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

const KEYS = ["search", "clinicId", "specializationId", "language", "type", "when", "sort", "page"];

export default async function FindDoctorPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole("patient");
  const params = await searchParams;
  const result = await apiGet<DoctorSearch>(`patient/doctors${listQuery(params, KEYS)}`);
  if (!result.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title="Find a doctor" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load doctors</AlertTitle>
          <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      </div>
    );
  }
  const d = result.body.data;
  return (
    <div className="space-y-6">
      <PageHeader title="Find a doctor" description="Book with any MediLink clinic. Times are shown in the clinic's local time." />
      <Suspense fallback={<div className="h-28 animate-pulse rounded-2xl bg-muted" />}>
        <DoctorFilters
          clinics={d.filters.clinics.map((c) => ({ value: c.id, label: c.city ? `${c.name}, ${c.city}` : c.name }))}
          specializations={d.filters.specializations.map((s) => ({ value: s.id, label: s.name }))}
          languages={d.filters.languages}
        />
      </Suspense>
      <p className="text-sm text-muted-foreground tabular" aria-live="polite">
        {formatCount(d.pagination.total)} {d.pagination.total === 1 ? "doctor" : "doctors"}
      </p>
      {d.items.length ? (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {d.items.map((doc) => (
            <li key={doc.id}>
              <DoctorCard d={doc} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={SearchX} title="No doctors match. Try fewer filters or another search." />
      )}
      {d.pagination.pages > 1 && (
        <Pagination page={d.pagination.page} pages={d.pagination.pages} total={d.pagination.total} limit={d.pagination.limit} pageHref={(p) => hrefWith("/patient/doctors", params, { page: p > 1 ? p : null })} />
      )}
    </div>
  );
}
