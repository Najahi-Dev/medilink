"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { FormMessage } from "@/components/auth/form-message";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FieldError } from "@/components/forms/field-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatCount } from "@/lib/format";

// One clinic settings section (C14): booking rules, reminders or message templates. Saves as a
// whole (PUT /clinic/settings/:section) or resets to the system values. Templates show a preview
// filled with sample details.

export type ClinicSettingField = {
  key: string;
  label: string;
  type: "int" | "bool" | "text";
  min?: number;
  max?: number;
  maxLength?: number;
  unit?: string;
  help?: string;
  default: string | number | boolean;
  value: string | number | boolean;
  source: "clinic" | "system" | "default";
};
export type ClinicSettingsSection = { id: string; label: string; description: string; fields: ClinicSettingField[] };

const SAMPLE: Record<string, string> = { patient: "Nimal", doctor: "Dr Perera", clinic: "your clinic", date: "Tue, Nov 24", time: "9:30 AM", reason: "The doctor is unwell" };
const preview = (text: string) => text.replace(/\{(\w+)\}/g, (m, name) => SAMPLE[name] ?? m);
const SOURCE: Record<ClinicSettingField["source"], string> = { clinic: "Set for this clinic.", system: "Using the MediLink-wide value.", default: "Default value." };
const asText = (v: string | number | boolean) => (typeof v === "boolean" ? v : String(v));

export function ClinicSettingsSectionForm({ initial }: { initial: ClinicSettingsSection }) {
  const router = useRouter();
  const [section, setSection] = useState(initial);
  const [draft, setDraft] = useState<Record<string, string | boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const valueOf = (f: ClinicSettingField) => (f.key in draft ? draft[f.key] : asText(f.value));
  const dirty = section.fields.filter((f) => f.key in draft && draft[f.key] !== asText(f.value));
  const fieldId = (key: string) => `cs-${key.replace(/\./g, "-")}`;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dirty.length) return;
    setPending(true);
    setError(null);
    setErrors({});
    try {
      const result = await apiFetch<{ data: { section: ClinicSettingsSection } }>(`/api/v1/clinic/settings/${section.id}`, {
        method: "PUT",
        json: { values: Object.fromEntries(dirty.map((f) => [f.key, f.type === "int" ? String(draft[f.key]).trim() : draft[f.key]])) },
      });
      setSection(result.data.section);
      setDraft({});
      toast.success(`${section.label} saved`);
      router.refresh();
    } catch (err) {
      const list = (err instanceof ApiError && (err.data?.data as { errors?: { field: string; message: string }[] } | undefined)?.errors) || [];
      if (list.length) {
        setErrors(Object.fromEntries(list.map((x) => [x.field, x.message])));
        document.getElementById(fieldId(list[0].field))?.focus();
        setError(`Fix ${formatCount(list.length)} ${list.length === 1 ? "setting" : "settings"} and try again.`);
      } else setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  };

  const reset = async () => {
    const result = await apiFetch<{ message: string; data: { section: ClinicSettingsSection } }>(`/api/v1/clinic/settings/${section.id}/reset`, { method: "POST" });
    setSection(result.data.section);
    setDraft({});
    toast.success(result.message === "Settings reset" ? `${section.label} back to the MediLink-wide values` : "Already using the MediLink-wide values");
    router.refresh();
  };

  return (
    <form onSubmit={save} noValidate aria-labelledby={`section-${section.id}`} className="min-w-0 rounded-2xl border bg-card">
      <div className="border-b px-4 py-4 sm:px-6">
        <h2 id={`section-${section.id}`} className="text-lg font-semibold tracking-[-0.01em]">
          {section.label}
        </h2>
        <p className="mt-0.5 max-w-[65ch] text-sm text-muted-foreground">{section.description}</p>
      </div>
      <div className="divide-y">
        {section.fields.map((f) => {
          const id = fieldId(f.key);
          const value = valueOf(f);
          const changed = f.key in draft && draft[f.key] !== asText(f.value);
          const hint = (
            <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted-foreground">
              {f.help && <span className="block text-sm">{f.help}</span>}
              {f.type === "int" && (
                <span>
                  {formatCount(f.min ?? 0)} to {formatCount(f.max ?? 0)} {f.unit}.{" "}
                </span>
              )}
              {changed ? "Changed, not saved yet." : SOURCE[f.source]}
            </p>
          );
          const describedBy = [`${id}-hint`, errors[f.key] ? `${id}-error` : null].filter(Boolean).join(" ");

          if (f.type === "bool") {
            const on = value === true;
            return (
              <div key={f.key} className="px-4 py-4 sm:px-6">
                <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4 has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-ring">
                  <span className="font-medium">{f.label}</span>
                  <input id={id} type="checkbox" role="switch" className="sr-only" checked={on} aria-describedby={describedBy} onChange={(e) => { const checked = e.currentTarget.checked; setDraft((d) => ({ ...d, [f.key]: checked })); }} />
                  <span className="inline-flex shrink-0 items-center gap-2 text-sm font-medium">
                    <span className={on ? "text-primary" : "text-muted-foreground"}>{on ? "On" : "Off"}</span>
                    <span aria-hidden className={cn("relative h-7 w-12 rounded-full border-2 transition-colors", on ? "border-primary bg-primary" : "border-border-strong bg-surface-subtle")}>
                      <span className={cn("absolute top-0.5 size-5 rounded-full shadow-sm transition-transform", on ? "translate-x-5.5 bg-primary-foreground" : "translate-x-0.5 bg-muted-foreground")} />
                    </span>
                  </span>
                </label>
                {hint}
                <FieldError id={`${id}-error`} message={errors[f.key]} />
              </div>
            );
          }

          return (
            <div key={f.key} className="grid gap-2 px-4 py-4 sm:px-6 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:gap-6">
              <label htmlFor={id} className="text-sm font-medium md:self-start md:pt-3.5">
                {f.label}
              </label>
              <div className="min-w-0">
                {f.type === "int" ? (
                  <div className="flex items-center gap-3">
                    <Input id={id} inputMode="numeric" pattern="[0-9]*" value={String(value)} onChange={(e) => { const next = e.currentTarget.value; setDraft((d) => ({ ...d, [f.key]: next })); }} className="w-28 tabular" aria-invalid={errors[f.key] ? true : undefined} aria-describedby={describedBy} />
                    {f.unit && <span className="text-sm text-muted-foreground">{f.unit}</span>}
                  </div>
                ) : (
                  <>
                    <textarea
                      id={id}
                      rows={3}
                      maxLength={f.maxLength}
                      value={String(value)}
                      onChange={(e) => { const next = e.currentTarget.value; setDraft((d) => ({ ...d, [f.key]: next })); }}
                      aria-invalid={errors[f.key] ? true : undefined}
                      aria-describedby={describedBy}
                      className="w-full min-w-0 rounded-lg border border-input bg-card px-3.5 py-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive dark:bg-input/30"
                    />
                    <p className="mt-1.5 rounded-lg bg-surface-subtle px-3 py-2 text-sm">
                      <span className="font-medium">Preview: </span>
                      {preview(String(value || f.default))}
                    </p>
                  </>
                )}
                {hint}
                <FieldError id={`${id}-error`} message={errors[f.key]} />
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {dirty.length ? `${formatCount(dirty.length)} unsaved ${dirty.length === 1 ? "change" : "changes"}` : "No unsaved changes"}
        </p>
        <FormMessage id={`section-${section.id}-message`} error={error} />
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <ConfirmDialog
            trigger={
              <Button type="button" variant="outline">
                <RotateCcw aria-hidden />
                Use MediLink-wide values
              </Button>
            }
            title={`Reset ${section.label.toLowerCase()}?`}
            description="This clinic's own values for this section are removed, so the MediLink-wide values (or defaults) apply again."
            confirmLabel="Reset section"
            cancelLabel="Keep my settings"
            icon={RotateCcw}
            onConfirm={reset}
          />
          <Button type="submit" disabled={!dirty.length || pending}>
            {pending && <Loader size="sm" label="Saving" />}
            Save {section.label.toLowerCase()}
          </Button>
        </div>
      </div>
    </form>
  );
}
