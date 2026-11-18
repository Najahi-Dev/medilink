import type { Metadata } from "next";
import { CompleteProfileForm, type ClinicOption, type PatientProfile } from "@/components/auth/complete-profile-form";
import { PageHeader } from "@/components/page-parts";
import { getAccessToken, requireRole } from "@/lib/auth/session";
import { backendFetch } from "@/lib/backend/server";

export const metadata: Metadata = { title: "Complete your profile - MediLink" };

// Complete profile (P3). Shown once after the first sign-in; can be skipped.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function WelcomePage() {
  const user = await requireRole("patient");
  const token = (await getAccessToken()) ?? undefined;
  const [profile, clinics] = await Promise.all([
    backendFetch<PatientProfile>("auth/patients/profile", { token }),
    backendFetch<{ items: { _id: string; name: string }[] }>("clinics?isActive=true&limit=100"),
  ]);
  const clinicOptions: ClinicOption[] = clinics.ok ? clinics.body.data.items.map((c) => ({ id: c._id, name: c.name })) : [];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title={`Welcome, ${user.name.split(" ")[0]}`}
        description="A few details help your doctor and remind you in the way you prefer. You can skip this and finish later from your profile."
      />
      <CompleteProfileForm profile={profile.ok ? profile.body.data : { name: user.name }} clinics={clinicOptions} />
    </div>
  );
}
