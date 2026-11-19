import type { Metadata } from "next";
import { AppointmentsView } from "@/components/clinic/views/appointments-view";
import type { SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Appointments - MediLink" };

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default function AppointmentsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <AppointmentsView searchParams={searchParams} />;
}
