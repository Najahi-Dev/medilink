import type { Metadata } from "next";
import { CircleAlert } from "lucide-react";
import { PageHeader } from "@/components/page-parts";
import { SettingsEditor } from "@/components/super-admin/settings/settings-editor";
import type { SettingsTab } from "@/components/super-admin/settings/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { param, type SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "System settings - MediLink" };

// System settings (S8): General, Security, Notifications, Payments, Appointments, Integrations
// and Maintenance. Data: GET /settings/system; each tab saves with PUT /settings/system/:tab.

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function SystemSettingsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole("super_admin");
  const params = await searchParams;
  const result = await apiGet<{ tabs: SettingsTab[] }>("settings/system");

  return (
    <div className="space-y-6">
      <PageHeader
        title="System settings"
        description="Settings for every clinic. Each value comes from this screen, the server setup (.env) or the default, in that order. Every save is recorded in the audit log."
      />
      {result.ok ? (
        <SettingsEditor initial={result.body.data.tabs} initialTab={param(params, "tab")} />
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
