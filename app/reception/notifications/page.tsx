import type { Metadata } from "next";
import { NotificationsPage } from "@/components/account/notifications-page";
import type { SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Notifications - MediLink" };

// Receptionist notifications (RC-0).
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function ReceptionNotificationsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <NotificationsPage role="reception" searchParams={await searchParams} />;
}
