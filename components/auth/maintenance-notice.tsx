"use client";

import { useEffect, useState } from "react";
import { Construction } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

// Shown above sign-in forms while a super admin has maintenance mode on (S8), so people learn
// it before typing their details. Renders nothing otherwise (and if the check fails).

type PublicSettings = { maintenance: { enabled: boolean; message: string }; supportEmail: string | null; supportPhone: string | null };

export function MaintenanceNotice() {
  const [settings, setSettings] = useState<PublicSettings | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/v1/settings/public", { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => alive && body?.data && setSettings(body.data))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!settings?.maintenance.enabled) return null;
  const contact = [settings.supportPhone, settings.supportEmail].filter(Boolean).join(" or ");
  return (
    <Alert variant="warning" role="status" className="mb-4">
      <Construction aria-hidden />
      <AlertTitle>Sign-in is paused</AlertTitle>
      <AlertDescription>
        <span className="block">{settings.maintenance.message}</span>
        {contact && <span className="mt-1 block">Need help now? Contact {contact}.</span>}
      </AlertDescription>
    </Alert>
  );
}
