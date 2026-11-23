"use client";

import { useMemo, useState } from "react";
import { BellRing, CircleAlert, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";

// Push notification switches and message templates (backend: pushService / pushController).
//  • system (super admin): master switch + each type's default text, for every clinic.
//  • clinic (clinic admin): this clinic's switch + its own text per type; "Reset" goes back to the
//    super admin's version. Only differences from that version are saved, so later system changes
//    still reach types the clinic didn't change.

type Version = { enabled: boolean; title: string; body: string };
export type PushType = Version & { type: string; label: string; who: string; source: "default" | "system" | "clinic"; fallback: Version };
export type PushSettings = { enabled: boolean; systemEnabled?: boolean; types: PushType[]; placeholders: string[] };

// Sample {title}/{body} per notification type, for the preview only.
const SAMPLES: Record<string, [string, string]> = {
  "appointment.booked": ["Appointment confirmed", "Fri, Nov 27 at 9:30 AM with Dr Nimal Jayawardena"],
  "appointment.rescheduled": ["Appointment moved", "Now Mon, Nov 30 at 10:00 AM with Dr Nimal Jayawardena"],
  "appointment.cancelled": ["Appointment cancelled", "Fri, Nov 27 at 9:30 AM with Dr Nimal Jayawardena"],
  "appointment.reminder": ["Reminder: appointment tomorrow", "Fri, Nov 27 at 9:30 AM at Central Clinic"],
  "appointment.schedule_conflict": ["Your appointment needs a new time", "Dr Perera is away on Nov 27. Please choose another time."],
  "support.reply": ["The clinic replied to your request", "Parking near the clinic (T-56ARAY)"],
  "support.resolved": ["Your request is resolved", "Parking near the clinic (T-56ARAY). You can rate how we handled it."],
  "support.assigned": ["A request was assigned to you", "Waiting time on Thursday (T-X3UAC2)"],
  "chat.message": ["New message from Central Clinic", "Yes, there is parking behind the building."],
  announcement: ["Clinic closed on Dec 25", "Central Clinic is closed for Christmas Day."],
};
const preview = (text: string, type: string) => {
  const [title, body] = SAMPLES[type] ?? ["Notification title", "Notification details"];
  const vars: Record<string, string> = { title, body, firstName: "Nadeesha", clinic: "Central Clinic", app: "MediLink" };
  return text.replace(/\{(\w+)\}/g, (m, name) => vars[name] ?? m).replace(/\s+/g, " ").trim();
};
const same = (a: Version, b: Version) => a.enabled === b.enabled && a.title.trim() === b.title.trim() && a.body.trim() === b.body.trim();

function Switch({ checked, onChange, label, description }: { checked: boolean; onChange: (on: boolean) => void; label: string; description?: string }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4 rounded-xl has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-ring">
      <span className="min-w-0">
        <span className="block font-medium">{label}</span>
        {description && <span className="block text-sm text-muted-foreground">{description}</span>}
      </span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.currentTarget.checked)} />
      <span className="inline-flex shrink-0 items-center gap-2 text-sm font-medium">
        <span className={cn("tabular", checked ? "text-primary" : "text-muted-foreground")}>{checked ? "On" : "Off"}</span>
        <span aria-hidden className={cn("relative h-7 w-12 rounded-full border-2 transition-colors", checked ? "border-primary bg-primary" : "border-border-strong bg-surface-subtle")}>
          <span className={cn("absolute top-0.5 size-5 rounded-full shadow-sm transition-transform", checked ? "translate-x-5.5 bg-primary-foreground" : "translate-x-0.5 bg-muted-foreground")} />
        </span>
      </span>
    </label>
  );
}

const SOURCE_LABEL = { default: "Default text", system: "System version", clinic: "This clinic's version" } as const;

export function PushSettingsEditor({ mode, initial, clinicName }: { mode: "system" | "clinic"; initial: PushSettings; clinicName?: string }) {
  const [saved, setSaved] = useState(initial);
  const [enabled, setEnabled] = useState(initial.enabled);
  const [types, setTypes] = useState<Record<string, Version>>(() => Object.fromEntries(initial.types.map((t) => [t.type, { enabled: t.enabled, title: t.title, body: t.body }])));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty = useMemo(
    () => enabled !== saved.enabled || saved.types.some((t) => !same(types[t.type], t)),
    [enabled, saved, types],
  );

  const update = (type: string, patch: Partial<Version>) => setTypes((all) => ({ ...all, [type]: { ...all[type], ...patch } }));

  const save = async () => {
    setPending(true);
    setError(null);
    // Save only what differs from the version it falls back to (built-in text, or the system's).
    const body = {
      enabled,
      types: Object.fromEntries(
        saved.types.flatMap((t) => {
          const v = types[t.type];
          if (same(v, t.fallback)) return [];
          return [[t.type, { enabled: v.enabled, ...(v.title.trim() !== t.fallback.title ? { title: v.title } : {}), ...(v.body.trim() !== t.fallback.body ? { body: v.body } : {}) }]];
        }),
      ),
    };
    try {
      const url = mode === "system" ? "/api/v1/push/settings" : "/api/v1/push/clinic-settings";
      const result = await apiFetch<{ data: PushSettings }>(url, { method: "PUT", json: body });
      setSaved(result.data);
      setEnabled(result.data.enabled);
      setTypes(Object.fromEntries(result.data.types.map((t) => [t.type, { enabled: t.enabled, title: t.title, body: t.body }])));
      toast.success("Push notification settings saved");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't save. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  };

  const systemOff = mode === "clinic" && saved.systemEnabled === false;

  return (
    <div className="space-y-6">
      {systemOff && (
        <Alert variant="warning">
          <CircleAlert aria-hidden />
          <AlertTitle>Switched off for every clinic</AlertTitle>
          <AlertDescription>The super admin has turned browser notifications off for MediLink. Your settings are kept and apply when it&apos;s turned back on.</AlertDescription>
        </Alert>
      )}

      <section className="rounded-2xl border bg-card p-4 sm:p-6">
        <Switch
          checked={enabled}
          onChange={setEnabled}
          label={mode === "system" ? "Send browser notifications" : `Send browser notifications for ${clinicName ?? "this clinic"}`}
          description={
            mode === "system"
              ? "Master switch for every clinic. Off: no browser notifications at all; email and SMS are unchanged."
              : "Off: people at this clinic get no browser notifications. Email and SMS are unchanged."
          }
        />
      </section>

      <section aria-labelledby="templates" className="space-y-3">
        <div>
          <h2 id="templates" className="text-[1.375rem] font-semibold tracking-[-0.015em]">Messages</h2>
          <p className="mt-1 max-w-[70ch] text-sm text-muted-foreground">
            Switch each kind of notification on or off and change its wording. You can use{" "}
            {saved.placeholders.map((p, i) => (
              <span key={p}>
                <code className="rounded bg-muted px-1 font-mono text-xs">{`{${p}}`}</code>
                {i < saved.placeholders.length - 1 ? " " : ""}
              </span>
            ))}
            . <code className="rounded bg-muted px-1 font-mono text-xs">{"{title}"}</code> and <code className="rounded bg-muted px-1 font-mono text-xs">{"{body}"}</code> are the notification&apos;s own details (date, doctor, request).
          </p>
        </div>

        <ul className={cn("space-y-3", !enabled && "opacity-60")}>
          {saved.types.map((t) => {
            const v = types[t.type];
            const changed = !same(v, t.fallback);
            return (
              <li key={t.type} className="rounded-2xl border bg-card p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{t.label}</p>
                    <p className="text-sm text-muted-foreground">
                      To: {t.who} · <span className={cn(changed && "font-medium text-foreground")}>{changed ? (mode === "clinic" ? "This clinic's version" : "Custom text") : SOURCE_LABEL[mode === "clinic" ? "system" : "default"]}</span>
                    </p>
                  </div>
                  <div className="w-36">
                    <Switch checked={v.enabled} onChange={(on) => update(t.type, { enabled: on })} label={v.enabled ? "Sent" : "Not sent"} />
                  </div>
                </div>
                <div className={cn("mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]", !v.enabled && "opacity-60")}>
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <Label htmlFor={`${t.type}-title`}>Title</Label>
                      <Input id={`${t.type}-title`} value={v.title} maxLength={80} onChange={(e) => update(t.type, { title: e.currentTarget.value })} className="font-mono" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`${t.type}-body`}>Text</Label>
                      <Input id={`${t.type}-body`} value={v.body} maxLength={240} onChange={(e) => update(t.type, { body: e.currentTarget.value })} className="font-mono" />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-sm font-medium">Preview (sample details)</p>
                    <div className="flex gap-3 rounded-xl border bg-surface-subtle p-3" aria-live="polite">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground" aria-hidden>
                        <BellRing className="size-4" />
                      </span>
                      <div className="min-w-0 text-sm">
                        <p className="font-semibold break-words">{preview(v.title, t.type) || "(no title)"}</p>
                        <p className="break-words text-muted-foreground">{preview(v.body, t.type)}</p>
                      </div>
                    </div>
                    {changed && (
                      <Button type="button" variant="ghost" size="sm" onClick={() => update(t.type, { ...t.fallback })}>
                        <RotateCcw aria-hidden />
                        {mode === "clinic" ? "Use the system version" : "Reset to default"}
                      </Button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Stays at the bottom of the screen while scrolling the list (phone tabs are hidden here). */}
      <div className="sticky bottom-0 z-20 -mx-4 border-t bg-card/95 pb-safe backdrop-blur sm:-mx-6 lg:-mx-8">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {error ? <span className="text-destructive">{error}</span> : dirty ? "You have unsaved changes" : "No unsaved changes"}
          </p>
          <Button type="button" onClick={save} disabled={!dirty || pending}>
            {pending && <Loader size="sm" label="Saving" className="text-current" />}
            {pending ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </div>
    </div>
  );
}
