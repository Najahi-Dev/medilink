import type { Metadata } from "next";
import { NotificationsPage } from "@/components/account/notifications-page";
import type { SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Notifications - MediLink" };

// Super admin notifications (the top-bar bell links here).
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function SuperAdminNotificationsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <NotificationsPage role="super_admin" searchParams={await searchParams} />;
}
