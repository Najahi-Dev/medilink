import type { Metadata } from "next";
import { ProfilePage } from "@/components/account/profile-page";

export const metadata: Metadata = { title: "Profile & security - MediLink" };

// Receptionist profile (RC-0): personal details, password, signed-in devices and their clinic.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default function ReceptionProfilePage() {
  return <ProfilePage role="reception" />;
}
