import type { Metadata } from "next";
import { ProfilePage } from "@/components/account/profile-page";

export const metadata: Metadata = { title: "Profile & security - MediLink" };

// Profile & security (S9).
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default function SuperAdminProfilePage() {
  return <ProfilePage role="super_admin" />;
}
