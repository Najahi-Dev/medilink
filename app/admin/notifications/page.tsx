import type { Metadata } from "next";
import { NotificationsPage } from "@/components/account/notifications-page";
import type { SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Notifications - MediLink" };

// Clinic admin notifications (C15).
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function AdminNotificationsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <NotificationsPage role="clinic_admin" searchParams={await searchParams} />;
}
