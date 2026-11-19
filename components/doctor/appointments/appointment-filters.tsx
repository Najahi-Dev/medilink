"use client";

import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const statusOptions = [
  ["all", "All statuses"],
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
        ? "grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1.4fr)_1fr_1fr_1fr_1fr]"
        : "grid gap-3 md:grid-cols-[minmax(0,1.4fr)_1fr_1fr]"}>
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
              <Input id="appointment-from" type="date" value={from} onChange={(event) => setFrom(event.currentTarget.value)} className="tabular" />
            </div>
            <div className="min-w-0 space-y-2">
              <Label htmlFor="appointment-to">To</Label>
              <Input id="appointment-to" type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.currentTarget.value)} className="tabular" />
            </div>
          </>
        )}

        <div className="min-w-0 space-y-2">
          <Label htmlFor="appointment-status">Status</Label>
          <select
            id="appointment-status"
            value={status}
            onChange={(event) => setStatus(event.currentTarget.value)}
            className="h-12 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 pointer-fine:h-11"
          >
            {statusOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>

        <div className="min-w-0 space-y-2">
          <Label htmlFor="appointment-type">Type</Label>
          <select
            id="appointment-type"
            value={type}
            onChange={(event) => setType(event.currentTarget.value)}
            className="h-12 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 pointer-fine:h-11"
          >
            <option value="all">All types</option>
            <option value="in_person">In-person</option>
            <option value="online">Online</option>
          </select>
        </div>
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