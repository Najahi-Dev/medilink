import type { Metadata } from "next";
import { CircleAlert } from "lucide-react";
import { PageHeader } from "@/components/page-parts";
import { PushSettingsEditor, type PushSettings } from "@/components/push/push-settings-editor";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";

export const metadata: Metadata = { title: "Push notifications - MediLink" };

// Super admin: browser push master switch and the default message for each notification type.
export const instant = false;

export default async function SuperAdminPushPage() {
  await requireRole("super_admin");
  const result = await apiGet<PushSettings>("push/settings");
  return (
    <div className="space-y-6">
      <PageHeader
        title="Push notifications"
        description="Browser notifications on people's phones and computers. Each person switches them on in their Profile; these are the defaults for every clinic, and clinic admins can change them for their clinic."
      />
      {result.ok ? (
        <PushSettingsEditor mode="system" initial={result.body.data} />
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
