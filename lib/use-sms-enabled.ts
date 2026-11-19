"use client";

import { useEffect, useState } from "react";

/**
 * Whether MediLink is sending text messages right now (super admin, S8 Integrations). null while
 * loading or if it can't be read, so forms keep offering SMS until they know it's off.
 * GET /settings/public (no sign-in).
 */
export function useSmsEnabled() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/v1/settings/public", { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (alive && typeof body?.data?.smsEnabled === "boolean") setEnabled(body.data.smsEnabled);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return enabled;
}
