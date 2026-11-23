import type { Metadata } from "next";
import { CircleAlert } from "lucide-react";
import { PageHeader } from "@/components/page-parts";
import { PushSettingsEditor, type PushSettings } from "@/components/push/push-settings-editor";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";

export const metadata: Metadata = { title: "Push notifications - MediLink" };

// Clinic admin: browser push on/off and message wording for this clinic (overrides the system's).
export const instant = false;

export default async function ClinicPushPage() {
  const user = await requireRole("clinic_admin");
  const result = await apiGet<PushSettings>("push/clinic-settings");
  return (
    <div className="space-y-6">
      <PageHeader
        title="Push notifications"
        description="Browser notifications for patients and staff of your clinic. Change the wording or switch a kind off; anything you don't change follows MediLink's system settings."
      />
      {result.ok ? (
        <PushSettingsEditor mode="clinic" initial={result.body.data} clinicName={user.clinic?.name} />
      ) : (
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load push settings</AlertTitle>
          <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
