import type { Metadata } from "next";
import { TicketsView } from "@/components/clinic/views/tickets-view";
import type { SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Complaints and inquiries - MediLink" };

// Reception requests (RC-6): patients' complaints, inquiries and feedback for this clinic.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default function ReceptionRequestsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <TicketsView searchParams={searchParams} base="/reception" seg="requests" role="reception" />;
}
