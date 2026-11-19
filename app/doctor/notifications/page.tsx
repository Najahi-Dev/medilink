import type { Metadata } from "next";
import { NotificationsPage } from "@/components/account/notifications-page";
import type { SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Notifications - MediLink" };

// Doctor notifications: newest first, with All / Unread filters and mark-read actions.
export const instant = false;

export default async function DoctorNotificationsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <NotificationsPage role="doctor" searchParams={await searchParams} />;
}
