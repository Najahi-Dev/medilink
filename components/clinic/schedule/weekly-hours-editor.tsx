"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { FormMessage } from "@/components/auth/form-message";
import { AffectedAppointmentsDialog } from "@/components/clinic/affected-appointments-dialog";
import type { Affected, Strategy } from "@/components/clinic/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader } from "@/components/ui/loader";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatClockTime, formatCount, formatDayOfWeek } from "@/lib/format";
import type { DoctorWeek, WeekResponse } from "./types";

// Replace a doctor's repeating weekly hours (C9): one or more sessions per weekday, inside the
// clinic's opening hours. PUT /clinic/schedules/:doctorId/weekly. Bookings that no longer fit are
// listed first (keep or cancel).

const WEEK = [1, 2, 3, 4, 5, 6, 0];
type Row = { key: number; dayOfWeek: number; startTime: string; endTime: string };
let nextKey = 1;
const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

export function WeeklyHoursButton({ doctor, clinicHours }: { doctor: DoctorWeek; clinicHours: WeekResponse["clinicHours"] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size="sm" className="h-12 pointer-fine:h-9" onClick={() => setOpen(true)} aria-label={`Edit ${doctor.name}'s weekly hours`}>
        <CalendarClock aria-hidden />
        Weekly hours
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent title={`${doctor.name}: weekly hours`} description="These repeat every week. Patients book in slots of the doctor's usual visit length.">
          {open && <WeeklyHoursForm doctor={doctor} clinicHours={clinicHours} onDone={() => setOpen(false)} />}
        </SheetContent>
      </Sheet>
    </>
  );
}

function WeeklyHoursForm({ doctor, clinicHours, onDone }: { doctor: DoctorWeek; clinicHours: WeekResponse["clinicHours"]; onDone: () => void }) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(() => doctor.recurring.map((r) => ({ key: nextKey++, ...r })));
  const [problems, setProblems] = useState<{ dayOfWeek: number; startTime: string; message: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [affected, setAffected] = useState<Affected | null>(null);

  const hoursOf = (dow: number) => {
    const h = clinicHours.find((c) => c.dayOfWeek === dow);
    if (!h) return clinicHours.length ? null : { open: "08:00", close: "18:00" };
    return h.isClosed ? null : { open: h.open, close: h.close };
  };

  const add = (dow: number) => {
    const h = hoursOf(dow);
    const mine = rows.filter((r) => r.dayOfWeek === dow).sort((a, b) => toMinutes(a.endTime) - toMinutes(b.endTime));
    const start = mine.length ? mine[mine.length - 1].endTime : h?.open ?? "09:00";
    const end = h && toMinutes(start) + 180 > toMinutes(h.close) ? h.close : `${String(Math.min(23, Math.floor((toMinutes(start) + 180) / 60))).padStart(2, "0")}:${start.slice(3)}`;
    setRows((r) => [...r, { key: nextKey++, dayOfWeek: dow, startTime: start, endTime: end }]);
  };
  const update = (key: number, patch: Partial<Row>) => setRows((r) => r.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  const send = async (strategy?: Strategy) => {
    const result = await apiFetch<{ data: { cancelled: number; newSlots: number } }>(`/api/v1/clinic/schedules/${doctor.id}/weekly`, {
      method: "PUT",
      json: { rules: rows.map(({ dayOfWeek, startTime, endTime }) => ({ dayOfWeek, startTime, endTime })), ...(strategy && { strategy }) },
    });
    const { cancelled } = result.data;
    toast.success(`${doctor.name}'s hours saved`, {
      description: cancelled ? `${formatCount(cancelled)} ${cancelled === 1 ? "appointment" : "appointments"} cancelled and the patients told.` : undefined,
    });
    router.refresh();
    onDone();
  };

  const save = async () => {
    setPending(true);
    setError(null);
    setProblems([]);
    try {
      await send();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && err.data?.data) setAffected(err.data.data as Affected);
      else if (err instanceof ApiError && err.code === "SESSIONS_INVALID") {
        setProblems(((err.data?.data as { problems?: typeof problems })?.problems) ?? []);
        setError("Some sessions need fixing. See the notes under each day.");
      } else setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-5">
      <ul className="divide-y rounded-xl border">
        {WEEK.map((dow) => {
          const day = formatDayOfWeek(dow);
          const h = hoursOf(dow);
          const mine = rows.filter((r) => r.dayOfWeek === dow);
          const dayProblems = problems.filter((p) => p.dayOfWeek === dow);
          return (
            <li key={dow} className="space-y-2 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  <span className="font-medium">{day}</span>
                  <span className="ml-2 text-sm text-muted-foreground tabular">
                    {h ? `Clinic ${formatClockTime(h.open)} to ${formatClockTime(h.close)}` : "Clinic closed"}
                  </span>
                </span>
                {h && (
                  <Button type="button" variant="ghost" size="sm" className="h-12 pointer-fine:h-9" onClick={() => add(dow)} aria-label={`Add a session on ${day}`}>
                    <Plus aria-hidden />
                    Add session
                  </Button>
                )}
              </div>
              {mine.length === 0 ? (
                <p className="text-sm text-muted-foreground">{h ? "Not working" : "No sessions (the clinic is closed)"}</p>
              ) : (
                mine.map((row) => (
                  <div key={row.key} className="flex flex-wrap items-center gap-2">
                    <Input type="time" aria-label={`${day} session start`} value={row.startTime} onChange={(e) => update(row.key, { startTime: e.currentTarget.value })} className="min-w-0 flex-1 tabular sm:max-w-36" />
                    <span className="text-muted-foreground" aria-hidden>
                      to
                    </span>
                    <Input type="time" aria-label={`${day} session end`} value={row.endTime} onChange={(e) => update(row.key, { endTime: e.currentTarget.value })} className="min-w-0 flex-1 tabular sm:max-w-36" />
                    <Button type="button" variant="ghost" size="icon" onClick={() => setRows((r) => r.filter((x) => x.key !== row.key))} aria-label={`Remove the ${day} session starting ${formatClockTime(row.startTime)}`}>
                      <Trash2 aria-hidden />
                    </Button>
                  </div>
                ))
              )}
              {dayProblems.map((p) => (
                <p key={p.startTime + p.message} className="rounded-lg bg-status-canc-bg px-3 py-2 text-sm text-status-canc-fg">
                  {formatClockTime(p.startTime)}: {p.message}
                </p>
              ))}
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-muted-foreground">
        Slots are {formatCount(doctor.slotMinutes)} minutes (their usual visit length). Times are clinic time.
      </p>
      <FormMessage id={`hours-${doctor.id}-message`} error={error} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" size="lg" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="button" size="lg" onClick={save} disabled={pending}>
          {pending && <Loader size="sm" label="Saving" className="text-current" />}
          Save weekly hours
        </Button>
      </div>
      <AffectedAppointmentsDialog
        open={affected !== null}
        onOpenChange={(o) => !o && setAffected(null)}
        affected={affected}
        title={`Some of ${doctor.name}'s bookings fall outside the new hours`}
        onChoose={async (strategy) => {
          try {
            await send(strategy);
          } catch (err) {
            throw new Error(err instanceof ApiError ? err.message : "We couldn't save the hours. Please try again.");
          }
        }}
      />
    </div>
  );
}
