import type { Metadata } from "next";
import Link from "next/link";
import { CircleAlert, Info } from "lucide-react";
import { ClinicSettingsSectionForm, type ClinicSettingsSection } from "@/components/clinic/settings/clinic-settings-section";
import { PageHeader } from "@/components/page-parts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";

export const metadata: Metadata = { title: "Clinic settings - MediLink" };

// Clinic settings (C14): booking rules, reminders and message templates for this clinic. Each
// section saves on its own; anything not set here uses the MediLink-wide value. GET /clinic/settings.

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function ClinicSettingsPage() {
  await requireRole("clinic_admin");
  const result = await apiGet<{ sections: ClinicSettingsSection[] }>("clinic/settings");

  return (
    <div className="space-y-6">
      <PageHeader title="Clinic settings" description="How booking works at your clinic and what patients are told. Changes apply to new bookings and messages straight away." />

      <Alert variant="info">
        <Info aria-hidden />
        <AlertTitle>Other clinic settings</AlertTitle>
        <AlertDescription>
          Opening hours and closures are on{" "}
          <Link href="/admin/clinic" className="font-medium underline underline-offset-4">
            Clinic details
          </Link>
          . Each doctor&apos;s slot length is their usual visit length, set on their page under{" "}
          <Link href="/admin/doctors" className="font-medium underline underline-offset-4">
            Doctors
          </Link>
          .
        </AlertDescription>
      </Alert>

      {result.ok ? (
        <div className="space-y-6">
          {result.body.data.sections.map((section) => (
            <ClinicSettingsSectionForm key={section.id} initial={section} />
          ))}
        </div>
      ) : (
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load the settings</AlertTitle>
          <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
