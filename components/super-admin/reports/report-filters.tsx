"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Building2, ChevronDown } from "lucide-react";
import { cn } from "cn";
import { SearchableSelect } from "@/components/forms/searchable-select";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/forms/date-time-picker";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { Sheet, SheetClose, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { formatCount } from "@/lib/format";
import { GROUPS, METRICS } from "./types";

// Report filters (S6). Every change goes into the URL, so the server page re-fetches and the
// view can be shared or bookmarked. Period presets count back from today in clinic time.

type Clinic = { id: string; name: string; code: string; isActive: boolean };

const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const diffDays = (start: string, end: string) =>
  Math.round((new Date(`${end}T00:00:00Z`).getTime() - new Date(`${start}T00:00:00Z`).getTime()) / 86_400_000) + 1;

const chip = (on: boolean) =>
  cn(
    "inline-flex h-12 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap select-none pointer-fine:h-10",
    "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
    on ? "border-2 border-primary bg-brand-soft text-primary" : "border-border-strong bg-card text-foreground hover:bg-accent",
  );

export function ReportFilters({
  clinics,
  range,
  groups = GROUPS,
  defaultGroup = "clinic",
}: {
  /** Which groupings to offer (clinic admins don't get "Clinic"). */
  groups?: typeof GROUPS;
  /** The grouping used when the URL has none. */
  defaultGroup?: string;
  /** Omit to hide the clinic picker (clinic admin reports). */
  clinics?: Clinic[];
  range: { startDate: string; endDate: string; today: string; maxDays: number };
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  const update = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const query = next.toString();
    startTransition(() => router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false }));
  };

  const { today } = range;
  const presets = [
    { label: "Last 30 days", start: addDays(today, -29) },
    { label: "Last 90 days", start: addDays(today, -89) },
    { label: "Last 12 months", start: addDays(today, -364) },
    { label: "This year", start: `${today.slice(0, 4)}-01-01` },
  ];
  const groupBy = params.get("groupBy") ?? defaultGroup;
  const selected = (params.get("clinicIds") ?? "").split(",").filter(Boolean);

  const onFromChange = (value: string) => {
    if (!value) return;
    let endDate = range.endDate;
    if (value > endDate) {
      endDate = value;
    } else if (diffDays(value, endDate) > range.maxDays) {
      const capped = addDays(value, range.maxDays - 1);
      endDate = capped < today ? capped : today;
    }
    update({ startDate: value, endDate });
  };

  const onToChange = (value: string) => {
    if (!value) return;
    let startDate = range.startDate;
    if (value < startDate) {
      startDate = value;
    } else if (diffDays(startDate, value) > range.maxDays) {
      startDate = addDays(value, -(range.maxDays - 1));
    }
    update({ startDate, endDate: value });
  };

  return (
    <div className={cn("space-y-4 rounded-2xl border bg-card p-4 sm:p-6", pending && "opacity-80")} aria-busy={pending || undefined}>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Period</legend>
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-end">
          <div className="flex flex-wrap gap-2">
            {presets.map((preset) => {
              const on = range.endDate === today && range.startDate === preset.start;
              return (
                <label key={preset.label} className={chip(on)}>
                  <input
                    type="radio"
                    name="report-period"
                    className="sr-only"
                    checked={on}
                    onChange={() => update({ startDate: preset.start, endDate: today })}
                  />
                  {preset.label}
                </label>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:w-[24rem]">
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="report-from">From</Label>
              <DateField
                key={`from-${range.startDate}`}
                id="report-from"
                className="tabular"
                defaultValue={range.startDate}
                max={today}
                onValueChange={onFromChange}
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="report-to">To</Label>
              <DateField
                key={`to-${range.endDate}`}
                id="report-to"
                className="tabular"
                defaultValue={range.endDate}
                max={today}
                onValueChange={onToChange}
              />
            </div>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">Up to {formatCount(range.maxDays)} days, in clinic time.</p>
      </fieldset>

      <div className="flex flex-col gap-4 lg:flex-row lg:flex-wrap lg:items-end lg:gap-x-6">
        <fieldset className="min-w-0 space-y-2 lg:shrink-0">
          <legend className="text-sm font-medium">Group by</legend>
          <div className="flex flex-wrap gap-2">
            {groups.map((group) => (
              <label key={group.value} className={chip(groupBy === group.value)}>
                <input
                  type="radio"
                  name="report-group"
                  className="sr-only"
                  checked={groupBy === group.value}
                  onChange={() => update({ groupBy: group.value === defaultGroup ? null : group.value })}
                />
                {group.label}
              </label>
            ))}
          </div>
        </fieldset>

        <SearchableSelect
          className="lg:w-72"
          id="report-metric"
          label="Compare by"
          options={METRICS.map((m) => ({ value: m.key, label: m.label }))}
          value={params.get("metric") ?? "total"}
          onChange={(value) => update({ metric: value && value !== "total" ? value : null })}
          searchPlaceholder="Search measures…"
          emptyText="No measure matches"
        />

        <div className="flex items-end gap-2 lg:w-auto">
          {clinics && <ClinicPicker clinics={clinics} selected={selected} onApply={(ids) => update({ clinicIds: ids.length ? ids.join(",") : null })} />}
          <span aria-live="polite" className="flex size-12 items-center justify-center">
            {pending && <Loader size="sm" label="Updating the report" />}
          </span>
        </div>
      </div>
    </div>
  );
}

function ClinicPicker({ clinics, selected, onApply }: { clinics: Clinic[]; selected: string[]; onApply: (ids: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>(selected);
  const summary = !selected.length
    ? "All active clinics"
    : selected.length === 1
      ? (clinics.find((c) => c.id === selected[0])?.name ?? "1 clinic")
      : `${formatCount(selected.length)} clinics`;

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (next) setDraft(selected);
        setOpen(next);
      }}
    >
      <div className="min-w-0 flex-1 space-y-1.5 lg:flex-none">
        <span className="block text-sm leading-none font-medium" id="report-clinics-label">
          Clinics
        </span>
        <SheetTrigger
          render={
            <Button variant="outline" className="w-full min-w-0 justify-between lg:w-64" aria-labelledby="report-clinics-label report-clinics-value" />
          }
        >
          <Building2 aria-hidden />
          <span id="report-clinics-value" className="min-w-0 flex-1 truncate text-left">
            {summary}
          </span>
          <ChevronDown aria-hidden />
        </SheetTrigger>
      </div>
      <SheetContent
        title="Choose clinics"
        description="Compare any clinics, including inactive ones. Choose none to include every active clinic."
        footer={
          <>
            <SheetClose render={<Button variant="outline" />}>Cancel</SheetClose>
            <Button variant="ghost" onClick={() => setDraft([])} disabled={!draft.length}>
              Clear
            </Button>
            <Button
              onClick={() => {
                onApply(draft);
                setOpen(false);
              }}
            >
              {draft.length ? `Show ${formatCount(draft.length)} ${draft.length === 1 ? "clinic" : "clinics"}` : "Show all active clinics"}
            </Button>
          </>
        }
      >
        <fieldset>
          <legend className="sr-only">Clinics</legend>
          <ul className="space-y-2">
            {clinics.map((clinic) => {
              const on = draft.includes(clinic.id);
              return (
                <li key={clinic.id}>
                  <label
                    className={cn(
                      "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2",
                      "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                      on ? "border-2 border-primary bg-brand-soft" : "border-border-strong bg-card hover:bg-accent",
                    )}
                  >
                    <input
                      type="checkbox"
                      className="size-5 shrink-0 accent-primary"
                      checked={on}
                      onChange={(e) => {
                        const checked = e.currentTarget.checked;
                        setDraft((d) => (checked ? [...d, clinic.id] : d.filter((x) => x !== clinic.id)));
                      }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium break-words">{clinic.name}</span>
                      <span className="block font-mono text-xs text-muted-foreground">{clinic.code}</span>
                    </span>
                    {!clinic.isActive && <span className="shrink-0 text-xs font-semibold tracking-[0.02em] text-muted-foreground">Inactive</span>}
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
      </SheetContent>
    </Sheet>
  );
}
