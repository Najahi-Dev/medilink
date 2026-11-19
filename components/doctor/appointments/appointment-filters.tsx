"use client";

import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/forms/date-time-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SearchableSelect } from "@/components/forms/searchable-select";
import { Segmented } from "@/components/forms/segmented";

const statusOptions = [
  ["pending", "Pending"],
  ["confirmed", "Confirmed"],
  ["arrived", "Arrived"],
  ["in_progress", "In consultation"],
  ["completed", "Completed"],
  ["cancelled", "Cancelled"],
  ["no_show", "No-show"],
  ["rescheduled", "Rescheduled"],
] as const;

export function AppointmentFilters({
  view,
  query,
  setQuery,
  from,
  setFrom,
  to,
  setTo,
  status,
  setStatus,
  type,
  setType,
  reset,
  activeFilters,
  count,
}: {
  view: "list" | "calendar";
  query: string;
  setQuery: (value: string) => void;
  from: string;
  setFrom: (value: string) => void;
  to: string;
  setTo: (value: string) => void;
  status: string;
  setStatus: (value: string) => void;
  type: string;
  setType: (value: string) => void;
  reset: () => void;
  activeFilters: number;
  count: number;
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-sm" aria-label="Appointment filters">
      <div className={view === "list"
        ? "grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))_minmax(15rem,1.1fr)]"
        : "grid gap-3 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(15rem,1fr)]"}>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="appointment-query">Patient</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              id="appointment-query"
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              placeholder="Name, Patient ID or reference"
              className="pl-9"
            />
          </div>
        </div>

        {view === "list" && (
          <>
            <div className="min-w-0 space-y-2">
              <Label htmlFor="appointment-from">From</Label>
              <DateField id="appointment-from" value={from} onValueChange={(value) => setFrom(value)} className="tabular" />
            </div>
            <div className="min-w-0 space-y-2">
              <Label htmlFor="appointment-to">To</Label>
              <DateField id="appointment-to" value={to} min={from || undefined} onValueChange={(value) => setTo(value)} className="tabular" />
            </div>
          </>
        )}

        <SearchableSelect
          id="appointment-status"
          label="Status"
          options={statusOptions.map(([value, label]) => ({ value, label }))}
          value={status === "all" ? "" : status}
          onChange={(value) => setStatus(value || "all")}
          allLabel="All statuses"
          searchPlaceholder="Search statuses…"
          emptyText="No status matches"
        />

        <Segmented
          legend="Type"
          name="appointment-type"
          value={type as "all" | "in_person" | "online"}
          onChange={setType}
          options={[
            { value: "all", label: "All" },
            { value: "in_person", label: "In person" },
            { value: "online", label: "Video" },
          ]}
        />
      </div>

      {activeFilters > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          <span className="text-muted-foreground tabular">
            {view === "list" ? `${count} appointment${count === 1 ? "" : "s"}` : "Filters applied to calendar"}
          </span>
          <Button type="button" variant="link" size="sm" onClick={reset}>Reset filters</Button>
        </div>
      )}
    </section>
  );
}