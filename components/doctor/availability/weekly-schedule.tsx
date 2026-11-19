"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { AffectedAppointmentsDialog } from "@/components/clinic/affected-appointments-dialog";
import type { Affected } from "@/components/clinic/types";
import { FormMessage } from "@/components/auth/form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatCount, formatClockTime, formatDayOfWeek } from "@/lib/format";

export type WeeklyRule = { dayOfWeek: number; startTime: string; endTime: string };
export type BlockedPeriod = {
  id: string;
  type: "leave" | "block";
  startAt: string;
  endAt: string;
  reason: string;
  note: string | null;
};

export type WeeklyAvailability = {
  doctorId: string;
  clinicName: string | null;
  timezone: string;
  today: string;
  slotMinutes: number;
  rules: WeeklyRule[];
  blocked: BlockedPeriod[];
};

type Session = { key: number; startTime: string; endTime: string };
type DayRow = { dayOfWeek: number; sessions: Session[] };
type Problem = { dayOfWeek: number; startTime: string; message: string };

const WEEK = [1, 2, 3, 4, 5, 6, 0];
let nextKey = 1;

const toMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

const makeRows = (rules: WeeklyRule[]): DayRow[] =>
  WEEK.map((dayOfWeek) => ({
    dayOfWeek,
    sessions: rules
      .filter((rule) => rule.dayOfWeek === dayOfWeek)
      .map((rule) => ({ key: nextKey++, startTime: rule.startTime, endTime: rule.endTime })),
  }));

export function WeeklySchedule({ initial }: { initial: WeeklyAvailability }) {
  const router = useRouter();
  const [saved, setSaved] = useState<DayRow[]>(() => makeRows(initial.rules));
  const [rows, setRows] = useState<DayRow[]>(() => makeRows(initial.rules));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<Problem[]>([]);
  const [affected, setAffected] = useState<Affected | null>(null);

  const dirty =
    JSON.stringify(rows.map((row) => ({ dayOfWeek: row.dayOfWeek, sessions: row.sessions.map(({ startTime, endTime }) => ({ startTime, endTime })) }))) !==
    JSON.stringify(saved.map((row) => ({ dayOfWeek: row.dayOfWeek, sessions: row.sessions.map(({ startTime, endTime }) => ({ startTime, endTime })) })));

  const totalSessions = rows.reduce((total, row) => total + row.sessions.length, 0);

  const updateSession = (dayOfWeek: number, key: number, patch: Partial<Session>) =>
    setRows((current) =>
      current.map((row) =>
        row.dayOfWeek === dayOfWeek
          ? { ...row, sessions: row.sessions.map((session) => (session.key === key ? { ...session, ...patch } : session)) }
          : row,
      ),
    );

  const addSession = (dayOfWeek: number) =>
    setRows((current) =>
      current.map((row) =>
        row.dayOfWeek === dayOfWeek
          ? { ...row, sessions: [...row.sessions, { key: nextKey++, startTime: "09:00", endTime: "12:00" }] }
          : row,
      ),
    );

  const removeSession = (dayOfWeek: number, key: number) =>
    setRows((current) =>
      current.map((row) =>
        row.dayOfWeek === dayOfWeek
          ? { ...row, sessions: row.sessions.filter((session) => session.key !== key) }
          : row,
      ),
    );

  const copyMonday = () => {
    const monday = rows.find((row) => row.dayOfWeek === 1);
    if (!monday) return;
    setRows((current) =>
      current.map((row) =>
        [2, 3, 4, 5].includes(row.dayOfWeek)
          ? {
              ...row,
              sessions: monday.sessions.map((session) => ({
                key: nextKey++,
                startTime: session.startTime,
                endTime: session.endTime,
              })),
            }
          : row,
      ),
    );
  };

  const localErrors = rows.flatMap((row) =>
    row.sessions.flatMap((session) => {
      if (toMinutes(session.endTime) <= toMinutes(session.startTime)) {
        return [{ dayOfWeek: row.dayOfWeek, startTime: session.startTime, message: "A session must end after it starts." }];
      }
      return [];
    }),
  );

  const send = async (strategy?: "keep" | "cancel") => {
    const rules = rows.flatMap((row) =>
      row.sessions
        .sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime))
        .map((session) => ({
          dayOfWeek: row.dayOfWeek,
          startTime: session.startTime,
          endTime: session.endTime,
        })),
    );
    const result = await apiFetch<{ data: { cancelled: number; removedSlots: number; newSlots: number } }>("/api/v1/availability/weekly/mine", {
      method: "PUT",
      json: { rules, ...(strategy && { strategy }) },
    });
    const cancelled = result.data.cancelled;
    toast.success("Weekly schedule saved", {
      description: cancelled
        ? `${formatCount(cancelled)} ${cancelled === 1 ? "appointment" : "appointments"} cancelled and the patients told.`
        : "Your bookable slots have been updated.",
    });
    setSaved(rows);
    setProblems([]);
    setError(null);
    router.refresh();
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    setProblems([]);
    try {
      await send();
    } catch (err) {
      if (err instanceof ApiError && err.code === "SCHEDULE_CONFLICT") {
        const clashes = ((err.data?.data as { affected?: Affected["affected"]; affectedCount?: number }) ?? {});
        setAffected({
          affectedCount: clashes.affectedCount ?? clashes.affected?.length ?? 0,
          affected: clashes.affected ?? [],
        });
      } else if (err instanceof ApiError && err.code === "SESSIONS_INVALID") {
        setProblems((((err.data?.data as { problems?: Problem[] })?.problems) ?? []));
      } else {
        setError(err instanceof ApiError ? err.message : "We couldn't save the schedule. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm" aria-labelledby="weekly-title">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-4 py-4 sm:px-5">
          <div>
            <h2 id="weekly-title" className="text-base font-semibold">Weekly schedule</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {totalSessions} sessions per week · {formatCount(initial.slotMinutes)} minute slots
            </p>
          </div>
          <Button type="button" variant="ghost" size="sm" className="h-12 pointer-fine:h-9" onClick={copyMonday}>
            <Copy aria-hidden />
            Copy Monday to weekdays
          </Button>
        </div>

        <div className="hidden grid-cols-[150px_minmax(0,1fr)_80px] gap-3 border-b border-border bg-muted/60 px-5 py-2.5 text-xs font-semibold text-muted-foreground 2xl:grid" aria-hidden>
          <span>Day</span>
          <span>Working hours</span>
          <span>Slots</span>
        </div>

        <ul className="divide-y divide-border">
          {rows.map((row) => {
            const day = formatDayOfWeek(row.dayOfWeek);
            const dayProblems = [...problems, ...localErrors].filter((problem) => problem.dayOfWeek === row.dayOfWeek);
            return (
              <li key={row.dayOfWeek} className={cn("px-4 py-4 sm:px-5", row.sessions.length === 0 && "bg-muted/40")}>
                <div className="grid gap-3 2xl:grid-cols-[150px_minmax(0,1fr)_80px] 2xl:items-start">
                  <div className="min-h-12 pt-2">
                    <p className="font-medium">{day}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {row.sessions.length ? `${row.sessions.length} ${row.sessions.length === 1 ? "session" : "sessions"}` : "Not available"}
                    </p>
                  </div>

                  {row.sessions.length ? (
                    <div className="space-y-2">
                      {row.sessions.map((session) => (
                        <div key={session.key} className="flex flex-wrap items-center gap-2">
                          <Input
                            type="time"
                            aria-label={`${day} session start`}
                            step={900}
                            value={session.startTime}
                            onChange={(event) => updateSession(row.dayOfWeek, session.key, { startTime: event.currentTarget.value })}
                            className="min-w-0 flex-1 tabular sm:max-w-36"
                          />
                          <span className="text-muted-foreground" aria-hidden>to</span>
                          <Input
                            type="time"
                            aria-label={`${day} session end`}
                            step={900}
                            value={session.endTime}
                            onChange={(event) => updateSession(row.dayOfWeek, session.key, { endTime: event.currentTarget.value })}
                            className="min-w-0 flex-1 tabular sm:max-w-36"
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeSession(row.dayOfWeek, session.key)}
                            aria-label={`Remove the ${day} session starting ${formatClockTime(session.startTime)}`}
                          >
                            <Trash2 aria-hidden />
                          </Button>
                        </div>
                      ))}
                      <Button type="button" variant="outline" size="sm" className="h-12 pointer-fine:h-9" onClick={() => addSession(row.dayOfWeek)}>
                        <Plus aria-hidden />
                        Add session
                      </Button>
                    </div>
                  ) : (
                    <div className="flex min-h-12 items-center">
                      <Button type="button" variant="outline" size="sm" className="h-12 pointer-fine:h-9" onClick={() => addSession(row.dayOfWeek)}>
                        <Plus aria-hidden />
                        Add availability
                      </Button>
                    </div>
                  )}

                  <p className="min-h-12 pt-3 text-sm text-muted-foreground tabular 2xl:text-center">
                    {row.sessions.reduce((total, session) => {
                      const minutes = Math.max(0, toMinutes(session.endTime) - toMinutes(session.startTime));
                      return total + Math.floor(minutes / initial.slotMinutes);
                    }, 0)} slots
                  </p>
                </div>

                {dayProblems.map((problem) => (
                  <p key={`${problem.startTime}-${problem.message}`} className="mt-2 rounded-lg bg-status-canc-bg px-3 py-2 text-sm text-status-canc-fg">
                    {formatClockTime(problem.startTime)}: {problem.message}
                  </p>
                ))}
              </li>
            );
          })}
        </ul>

        <div className="flex flex-col-reverse gap-2 border-t border-border bg-muted/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-end sm:px-5">
          <p className="text-xs text-muted-foreground sm:mr-auto">
            {initial.clinicName ? `${initial.clinicName} · ` : ""}Clinic time{dirty ? " · Unsaved changes" : " · All changes saved"}
          </p>
          <Button type="button" variant="ghost" onClick={() => setRows(saved)} disabled={!dirty || saving}>
            Discard
          </Button>
          <Button type="button" onClick={save} disabled={!dirty || saving || localErrors.length > 0}>
            {saving && <Loader size="sm" label="Saving" className="text-current" />}
            Save schedule
          </Button>
        </div>
        <FormMessage id="weekly-schedule-message" error={error} />
      </section>

      <AffectedAppointmentsDialog
        open={affected !== null}
        onOpenChange={(open) => !open && setAffected(null)}
        affected={affected}
        title="Appointments are outside the new hours"
        description={`${formatCount(affected?.affectedCount ?? 0)} booked ${affected?.affectedCount === 1 ? "appointment is" : "appointments are"} outside the schedule you chose.`}
        keepLabel="Save and keep appointments"
        keepNote="Kept appointments stay booked even if they fall outside your normal hours."
        onChoose={async (strategy) => {
          await send(strategy);
          setAffected(null);
        }}
      />
    </>
  );
}
