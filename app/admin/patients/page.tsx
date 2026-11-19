import type { Metadata } from "next";
import { PatientsView } from "@/components/clinic/views/patients-view";
import type { SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Patients - MediLink" };

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default function PatientsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <PatientsView searchParams={searchParams} />;
}
