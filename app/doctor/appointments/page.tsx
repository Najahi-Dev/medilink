"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, List } from "lucide-react";
import { cn } from "cn";
import { PageHeader } from "@/components/page-parts";
import { AppointmentFilters } from "@/components/doctor/appointments/appointment-filters";
import { DoctorAppointmentsTable } from "@/components/doctor/appointments/doctor-appointments-table";
import { AppointmentsCalendar } from "@/components/doctor/appointments/appointments_calendar";
import { ApiError, apiFetch } from "@/lib/api/client";
import type { VisitStatus } from "@/components/appointments/visit-status-badge";

export type DoctorAppointmentRow = {
  _id: string;
  bookingReference: string | null;
  startsAt: string;
  endsAt: string | null;
  consultationType: "in_person" | "online";
  reason: string | null;
  status: VisitStatus;
  patientId: { name: string; patientId: string | null; mobile: string | null } | null;
  serviceId: { name: string } | null;
};

type Response = {
  items: DoctorAppointmentRow[];
  pagination: { page: number; limit: number; total: number; pages: number };
};

const toLocalKey = (iso: string) => {
  const date = new Date(iso);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

export default function DoctorAppointmentsPage() {
  const [rows, setRows] = useState<DoctorAppointmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<"list" | "calendar">("list");
  const [query, setQuery] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [status, setStatus] = useState("all");
  const [type, setType] = useState("all");

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ page: "1", limit: "100", sortBy: "startsAt", sortOrder: "asc" });
        if (status !== "all") params.set("status", status);
        if (type !== "all") params.set("consultationType", type);
        if (query.trim()) params.set("patientSearch", query.trim());
        if (view === "list" && from) params.set("startDate", `${from}T00:00:00.000Z`);
        if (view === "list" && to) params.set("endDate", `${to}T23:59:59.999Z`);
        const result = await apiFetch<{ data: Response }>(`/api/v1/appointments/doctor/mine?${params}`);
        setRows(result.data.items);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "We couldn't load your appointments.");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [from, query, status, to, type, view]);

  const listRows = useMemo(
    () =>
      rows.filter((row) => {
        const key = toLocalKey(row.startsAt);
        return (!from || key >= from) && (!to || key <= to);
      }),
    [from, rows, to],
  );

  const reset = () => {
    setQuery("");
    setFrom("");
    setTo("");
    setStatus("all");
    setType("all");
  };

  const confirm = async (row: DoctorAppointmentRow) => {
    await apiFetch(`/api/v1/appointments/${row._id}/status`, {
      method: "POST",
      json: { status: "confirmed" },
    });
    setRows((current) => current.map((item) => (item._id === row._id ? { ...item, status: "confirmed" } : item)));
  };

  const activeFilters = [query.trim(), from, to, status !== "all", type !== "all"].filter(Boolean).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Appointments"
        description="Paid bookings ready for consultation at MediLink and online."
        actions={
          <div role="radiogroup" aria-label="Appointments view" className="flex gap-1 rounded-xl border border-border bg-card p-1 shadow-sm">
            {([
              ["list", "List", List],
              ["calendar", "Calendar", CalendarDays],
            ] as const).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={view === value}
                onClick={() => setView(value)}
                className={cn(
                  "inline-flex h-12 min-w-24 items-center justify-center gap-2 rounded-lg px-3.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-fine:h-10",
                  view === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-4" aria-hidden />
                {label}
              </button>
            ))}
          </div>
        }
      />

      <AppointmentFilters
        view={view}
        query={query}
        setQuery={setQuery}
        from={from}
        setFrom={setFrom}
        to={to}
        setTo={setTo}
        status={status}
        setStatus={setStatus}
        type={type}
        setType={setType}
        reset={reset}
        activeFilters={activeFilters}
        count={listRows.length}
      />

      {error ? (
        <div role="alert" className="rounded-xl border border-status-canc-border bg-status-canc-bg p-4 text-sm text-status-canc-fg">
          {error}
        </div>
      ) : view === "list" ? (
        <DoctorAppointmentsTable rows={listRows} loading={loading} onConfirm={confirm} reset={reset} />
      ) : (
        <AppointmentsCalendar rows={rows} loading={loading} />
      )}
    </div>
  );
}