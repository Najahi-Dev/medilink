import type { Metadata } from "next";
import { AppointmentsView } from "@/components/clinic/views/appointments-view";
import type { SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Appointments - MediLink" };

// Reception appointments (RC-5): the clinic's bookings, with check-in, payment at the desk, print
// slip, reschedule and cancel in the detail panel.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default function ReceptionAppointmentsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <AppointmentsView searchParams={searchParams} base="/reception" role="reception" />;
}
