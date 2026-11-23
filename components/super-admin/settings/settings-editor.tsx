"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  Construction,
  CreditCard,
  CalendarClock,
  KeyRound,
  Mail,
  MessageSquareText,
  RotateCcw,
  Settings2,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ChoiceCards } from "@/components/forms/choice-cards";
import { FieldError } from "@/components/forms/field-error";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatCount } from "@/lib/format";
import { SmsBalance } from "./sms-balance";
import { TestSms } from "./test-sms";
import type { SettingField, SettingsTab } from "./types";

// System settings (S8). One tab at a time is saved as a whole (Save) or set back to the server
// values (Reset). Edits stay while you switch tabs; tabs with unsaved edits show a dot. Secrets are
// never shown: typing a new one replaces it, leaving the box empty keeps the saved one.

const TAB_ICON: Record<string, LucideIcon> = {
  general: Settings2,
  security: ShieldCheck,
  notifications: Bell,
  payments: CreditCard,
  appointments: CalendarClock,
  email: Mail,
  sms: MessageSquareText,
  maintenance: Construction,
};

type Draft = Record<string, string | boolean>;
const fieldId = (key: string) => `setting-${key.replace(/\./g, "-")}`;
const original = (field: SettingField): string | boolean =>
  field.type === "bool"
    ? Boolean(field.value)
    : field.type === "secret"
      ? ""
      : String(field.value ?? "");

function sourceText(field: SettingField) {
  if (field.type === "secret") {
    if (!field.isSet) return "Not set.";
    return field.source === "environment"
      ? `Set in the server setup (${field.envName}). Type a new one to replace it.`
      : "Saved. Type a new one to replace it.";
  }
  if (field.source === "environment")
    return `From the server setup (${field.envName}).`;
  if (field.source === "database")
    return field.envName
      ? "Saved here. Clear it to use the server setup again."
      : "Saved here.";
  return "Default value.";
}

export function SettingsEditor({
  initial,
  initialTab,
}: {
  initial: SettingsTab[];
  initialTab?: string;
}) {
  const router = useRouter();
  const [tabs, setTabs] = useState(initial);
  // "integrations" was split into Email and SMS; old links land on Email.
  const wanted = initialTab === "integrations" ? "email" : initialTab;
  const [activeId, setActiveId] = useState(
    initial.some((t) => t.id === wanted) ? wanted! : initial[0].id,
  );
  const [draft, setDraft] = useState<Draft>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const tab = tabs.find((t) => t.id === activeId)!;
  const valueOf = (field: SettingField) =>
    field.key in draft ? draft[field.key] : original(field);
  const isDirty = (field: SettingField) =>
    field.key in draft && draft[field.key] !== original(field);
  const dirtyIn = (t: SettingsTab) => t.fields.filter(isDirty);
  const dirty = dirtyIn(tab);
  const maintenanceOn = Boolean(
    tabs
      .find((t) => t.id === "maintenance")
      ?.fields.find((f) => f.key === "maintenance.enabled")?.value,
  );
  const turningMaintenanceOn =
    tab.id === "maintenance" &&
    dirty.some((f) => f.key === "maintenance.enabled") &&
    draft["maintenance.enabled"] === true;

  const choose = (id: string) => {
    setActiveId(id);
    setErrors({});
    window.history.replaceState(null, "", `?tab=${id}`);
  };

  const set = (key: string, value: string | boolean) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (errors[key])
      setErrors((all) =>
        Object.fromEntries(Object.entries(all).filter(([k]) => k !== key)),
      );
  };

  const replaceTab = (next: SettingsTab) => {
    setTabs((all) => all.map((t) => (t.id === next.id ? next : t)));
    setDraft((d) =>
      Object.fromEntries(
        Object.entries(d).filter(
          ([key]) => !next.fields.some((f) => f.key === key),
        ),
      ),
    );
    setErrors({});
  };

  const save = async () => {
    setSaving(true);
    try {
      const values = Object.fromEntries(
        dirty.map((f) => [
          f.key,
          f.type === "int" ? String(draft[f.key]).trim() : draft[f.key],
        ]),
      );
      const result = await apiFetch<{
        message: string;
        data: { tab: SettingsTab };
      }>(`/api/v1/settings/system/${tab.id}`, {
        method: "PUT",
        json: { values },
      });
      replaceTab(result.data.tab);
      toast.success(
        result.message === "Nothing changed"
          ? "Nothing changed"
          : `${tab.label} settings saved`,
      );
      router.refresh();
    } catch (error) {
      const list =
        (error instanceof ApiError &&
          (
            error.data?.data as
              { errors?: { field: string; message: string }[] } | undefined
          )?.errors) ||
        [];
      if (list.length) {
        setErrors(Object.fromEntries(list.map((e) => [e.field, e.message])));
        document.getElementById(fieldId(list[0].field))?.focus();
        throw new Error(
          `Fix ${formatCount(list.length)} ${list.length === 1 ? "setting" : "settings"} and try again.`,
        );
      }
      throw error instanceof Error
        ? error
        : new Error("We couldn't save these settings. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const saveWithToast = () =>
    save().catch((error: Error) => {
      toast.error(error.message);
    });

  const reset = async () => {
    const result = await apiFetch<{
      message: string;
      data: { tab: SettingsTab };
    }>(`/api/v1/settings/system/${tab.id}/reset`, { method: "POST" });
    replaceTab(result.data.tab);
    toast.success(
      result.message === "Settings reset"
        ? `${tab.label} settings reset`
        : "Already using the server values",
    );
    router.refresh();
  };

  return (
    <div className="space-y-4">
      {maintenanceOn && (
        <Alert variant="warning" role="status">
          <TriangleAlert aria-hidden />
          <AlertTitle>Maintenance mode is on</AlertTitle>
          <AlertDescription>
            Only super admins can use MediLink. Patients and staff see your
            maintenance message.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start">
        <nav aria-label="Settings sections" className="lg:sticky lg:top-20">
          <ul className="flex flex-wrap gap-2 lg:flex-col lg:gap-1">
            {tabs.map((t) => {
              const Icon = TAB_ICON[t.id] ?? Settings2;
              const current = t.id === activeId;
              const unsaved = dirtyIn(t).length > 0;
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => choose(t.id)}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "inline-flex h-12 w-full items-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-fine:h-10",
                      "lg:rounded-lg lg:border-transparent lg:px-3",
                      current
                        ? "border-2 border-primary bg-brand-soft text-primary lg:border-primary"
                        : "border-border-strong bg-card text-foreground hover:bg-accent lg:bg-transparent",
                    )}
                  >
                    <Icon className="size-4 shrink-0" aria-hidden />
                    <span className="flex-1 text-left">{t.label}</span>
                    {unsaved && (
                      <span
                        className="size-2 shrink-0 rounded-full bg-brand"
                        title="Unsaved changes"
                      >
                        <span className="sr-only">(unsaved changes)</span>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="min-w-0 space-y-4">
          <form
            noValidate
            aria-labelledby="settings-tab-title"
            className="min-w-0 rounded-2xl border bg-card"
            onSubmit={(e) => {
              e.preventDefault();
              if (dirty.length && !turningMaintenanceOn) void saveWithToast();
            }}
          >
            <div className="border-b px-4 py-4 sm:px-6">
              <h2
                id="settings-tab-title"
                className="text-[1.375rem] font-semibold tracking-[-0.015em]"
              >
                {tab.label}
              </h2>
              <p className="mt-0.5 max-w-[65ch] text-sm text-muted-foreground">
                {tab.description}
              </p>
            </div>

            <div className="divide-y">
              {tab.fields.map((field) => (
                <FieldRow
                  key={field.key}
                  field={field}
                  value={valueOf(field)}
                  error={errors[field.key]}
                  dirty={isDirty(field)}
                  onChange={(v) => set(field.key, v)}
                />
              ))}
            </div>

            <div className="sticky bottom-0 z-10 flex flex-col gap-3 rounded-b-2xl border-t bg-card/95 px-4 py-3 pb-safe backdrop-blur sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {dirty.length
                  ? `${formatCount(dirty.length)} unsaved ${dirty.length === 1 ? "change" : "changes"}`
                  : "No unsaved changes"}
              </p>
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <ConfirmDialog
                  trigger={
                    <Button type="button" variant="outline">
                      <RotateCcw aria-hidden />
                      Reset tab
                    </Button>
                  }
                  title={`Reset ${tab.label.toLowerCase()} settings?`}
                  description="Every value saved on this tab is removed, so the server setup or the default applies again. Secrets saved here are removed too."
                  confirmLabel="Reset to server values"
                  cancelLabel="Keep my settings"
                  icon={RotateCcw}
                  onConfirm={reset}
                />
                {dirty.length > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => replaceTab(tab)}
                  >
                    Undo changes
                  </Button>
                )}
                {turningMaintenanceOn ? (
                  <ConfirmDialog
                    trigger={
                      <Button type="button">Turn on maintenance mode</Button>
                    }
                    title="Turn on maintenance mode?"
                    description="Patients and staff are stopped straight away, even in the middle of a task, and can't sign in until you turn it off. Super admins can keep working."
                    confirmLabel="Turn on maintenance mode"
                    cancelLabel="Keep MediLink open"
                    tone="destructive"
                    icon={Construction}
                    onConfirm={save}
                  />
                ) : (
                  <Button type="submit" disabled={!dirty.length || saving}>
                    {saving && <Loader size="sm" label="Saving" />}
                    Save {tab.label.toLowerCase()}
                  </Button>
                )}
              </div>
            </div>
          </form>
          {tab.id === "sms" && <SmsBalance unsaved={dirty.length > 0} />}
          {tab.id === "sms" && <TestSms unsaved={dirty.length > 0} />}
        </div>
      </div>
    </div>
  );
}

function FieldRow({
  field,
  value,
  error,
  dirty,
  onChange,
}: {
  field: SettingField;
  value: string | boolean;
  error?: string;
  dirty: boolean;
  onChange: (value: string | boolean) => void;
}) {
  const id = fieldId(field.key);
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hintId, error ? errorId : null]
    .filter(Boolean)
    .join(" ");
  const hint = (
    <p id={hintId} className="mt-1.5 text-xs text-muted-foreground">
      {field.help && <span className="block text-sm">{field.help}</span>}
      {field.type === "int" && field.min !== undefined && (
        <span>
          {`${formatCount(field.min)} to ${formatCount(field.max ?? 0)}${field.unit ? ` ${field.unit}` : ""}. `}
        </span>
      )}
      {field.maxLength && field.type !== "secret" && field.type !== "bool" && (
        <span>Up to {formatCount(field.maxLength)} characters. </span>
      )}
      <span>{dirty ? "Changed, not saved yet." : sourceText(field)}</span>
    </p>
  );

  if (field.type === "bool") {
    const on = value === true;
    return (
      <div className="px-4 py-4 sm:px-6">
        <label
          className={cn(
            "flex min-h-12 cursor-pointer items-center justify-between gap-4 rounded-xl",
            "has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-ring",
          )}
        >
          <span className="min-w-0 font-medium">{field.label}</span>
          <input
            id={id}
            type="checkbox"
            role="switch"
            className="peer sr-only"
            checked={on}
            aria-describedby={describedBy}
            onChange={(e) => onChange(e.currentTarget.checked)}
          />
          <span className="inline-flex shrink-0 items-center gap-2 text-sm font-medium">
            <span
              className={cn(
                "tabular",
                on ? "text-primary" : "text-muted-foreground",
              )}
            >
              {on ? "On" : "Off"}
            </span>
            <span
              aria-hidden
              className={cn(
                "relative h-7 w-12 rounded-full border-2 transition-colors",
                on
                  ? "border-primary bg-primary"
                  : "border-border-strong bg-surface-subtle",
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 size-5 rounded-full shadow-sm transition-transform",
                  on
                    ? "translate-x-5.5 bg-primary-foreground"
                    : "translate-x-0.5 bg-muted-foreground",
                )}
              />
            </span>
          </span>
        </label>
        {hint}
        <FieldError id={errorId} message={error} />
      </div>
    );
  }

  if (field.type === "select" && field.options) {
    return (
      <div className="px-4 py-4 sm:px-6">
        <ChoiceCards
          legend={field.label}
          name={id}
          options={field.options}
          value={String(value)}
          onChange={(v) => onChange(v)}
          describedBy={describedBy}
        />
        {hint}
        <FieldError id={errorId} message={error} />
      </div>
    );
  }

  const common = {
    id,
    "aria-describedby": describedBy,
    "aria-invalid": error ? true : undefined,
    value: String(value),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      onChange(e.currentTarget.value),
  };

  return (
    <div className="grid gap-2 px-4 py-4 sm:px-6 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] md:gap-6">
      <Label htmlFor={id} className="md:self-start md:pt-3.5">
        {field.label}
        {!field.required && field.type !== "int" && field.type !== "secret" && (
          <span className="font-normal text-muted-foreground"> (optional)</span>
        )}
      </Label>
      <div className="min-w-0">
        {field.type === "text" ? (
          <textarea
            {...common}
            rows={3}
            maxLength={field.maxLength}
            className="w-full min-w-0 rounded-lg border border-input bg-card px-3.5 py-2.5 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30"
          />
        ) : field.type === "int" ? (
          <div className="flex items-center gap-3">
            <Input
              {...common}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              className="w-32 tabular"
            />
            {field.unit && (
              <span className="text-sm text-muted-foreground">
                {field.unit}
              </span>
            )}
          </div>
        ) : field.type === "secret" ? (
          <div className="space-y-2">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-[0.02em]",
                field.isSet
                  ? "border-status-conf-border bg-status-conf-bg text-status-conf-fg"
                  : "border-dashed border-status-pend-border bg-status-pend-bg text-status-pend-fg",
              )}
            >
              <KeyRound className="size-3.5" aria-hidden />
              {field.isSet ? "Set" : "Not set"}
            </span>
            <Input
              {...common}
              type="password"
              autoComplete="new-password"
              placeholder={
                field.isSet
                  ? "Leave empty to keep the saved value"
                  : "Enter a value"
              }
            />
          </div>
        ) : (
          <Input
            {...common}
            type={
              field.type === "email"
                ? "email"
                : field.type === "url"
                  ? "url"
                  : field.inputMode === "tel"
                    ? "tel"
                    : "text"
            }
            inputMode={
              field.type === "email"
                ? "email"
                : field.type === "url"
                  ? "url"
                  : field.inputMode
            }
            autoComplete="off"
            spellCheck={false}
            maxLength={field.maxLength}
            placeholder={field.type === "url" ? "https://" : undefined}
          />
        )}
        {hint}
        <FieldError id={errorId} message={error} />
      </div>
    </div>
  );
}
