import type { Metadata } from "next";
import { TicketView } from "@/components/clinic/views/ticket-view";

export const metadata: Metadata = { title: "Request - MediLink" };

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  return <TicketView params={params} />;
}
