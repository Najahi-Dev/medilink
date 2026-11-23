"use client";

import { useEffect, useState } from "react";
import { BellOff, BellRing, CircleAlert, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { disablePush, enablePush, pushState, type PushState } from "@/lib/push";

// "Browser notifications" on every profile: switch push on/off for THIS device and send a test.
// Each browser/device is switched on separately; what gets pushed is set by the super admin and
// the clinic admin (Push notifications screens).

const COPY: Record<PushState, string> = {
  unsupported: "This browser can't show notifications. Try Chrome, Edge, Firefox or Safari (on iPhone, add MediLink to your Home Screen first).",
  denied: "Notifications are blocked for MediLink in this browser. Allow them in the browser's site settings (the icon next to the address), then come back.",
  off: "Get booking changes, reminders and replies to your requests on this device, even when MediLink isn't open.",
  on: "On for this device. You'll get MediLink notifications here even when the site is closed.",
};

export function PushToggle() {
  const [state, setState] = useState<PushState | null>(null);
  const [pending, setPending] = useState<"toggle" | "test" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    pushState()
      .then((s) => alive && setState(s))
      .catch(() => alive && setState("off"));
    return () => {
      alive = false;
    };
  }, []);

  const toggle = async () => {
    setPending("toggle");
    setError(null);
    try {
      const next = state === "on" ? await disablePush() : await enablePush();
      setState(next);
      if (next === "on") toast.success("Browser notifications are on for this device");
      else if (state === "on") toast.success("Browser notifications are off for this device");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't change notifications on this device. Please try again.");
    } finally {
      setPending(null);
    }
  };

  const test = async () => {
    setPending("test");
    setError(null);
    try {
      await apiFetch("/api/v1/push/test", { method: "POST" });
      toast.success("Test notification sent. It should appear in a moment.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't send a test notification.");
    } finally {
      setPending(null);
    }
  };

  if (!state) return <div className="h-20 animate-pulse rounded-xl bg-muted" aria-label="Checking this browser" />;
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-primary" aria-hidden>
          {state === "on" ? <BellRing className="size-5" /> : <BellOff className="size-5" />}
        </span>
        <div className="min-w-0">
          <p className="font-semibold">{state === "on" ? "On for this device" : state === "denied" ? "Blocked in this browser" : state === "unsupported" ? "Not available here" : "Off for this device"}</p>
          <p className="max-w-[55ch] text-sm text-muted-foreground">{COPY[state]}</p>
        </div>
      </div>
      {(state === "on" || state === "off") && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant={state === "on" ? "outline" : "default"} onClick={toggle} disabled={pending !== null}>
            {pending === "toggle" ? <Loader size="sm" label="Working" className="text-current" /> : state === "on" ? <BellOff aria-hidden /> : <BellRing aria-hidden />}
            {state === "on" ? "Turn off on this device" : "Turn on browser notifications"}
          </Button>
          {state === "on" && (
            <Button type="button" variant="ghost" onClick={test} disabled={pending !== null}>
              {pending === "test" ? <Loader size="sm" label="Sending" className="text-current" /> : <Send aria-hidden />}
              Send a test
            </Button>
          )}
        </div>
      )}
      <div aria-live="polite">
        {error && (
          <p className="flex items-start gap-2 rounded-lg bg-status-canc-bg px-3 py-2 text-sm text-status-canc-fg">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
