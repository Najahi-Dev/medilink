import type { Metadata } from "next";
import { ProfilePage } from "@/components/account/profile-page";

export const metadata: Metadata = { title: "Profile & security - MediLink" };
export const instant = false;

export default function DoctorProfilePage() {
  return <ProfilePage role="doctor" />;
}
