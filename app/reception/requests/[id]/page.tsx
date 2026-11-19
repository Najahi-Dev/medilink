import type { Metadata } from "next";
import { TicketView } from "@/components/clinic/views/ticket-view";

export const metadata: Metadata = { title: "Request - MediLink" };

// One complaint, inquiry or feedback at the front desk (RC-6).
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default function ReceptionRequestPage({ params }: { params: Promise<{ id: string }> }) {
  return <TicketView params={params} base="/reception" seg="requests" role="reception" />;
}
