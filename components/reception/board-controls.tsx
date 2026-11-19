"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, LogIn } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";

// Client pieces of the reception day board (RC-1): the day switcher, one-tap check-in, and a quiet
// refresh every minute while the tab is visible (so arrivals from other desks show up).

const addDays = (key: string, n: number) => {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export function DaySwitcher({ date, today, path }: { date: string; today: string; path: string }) {
  const router = useRouter();
  const go = (key: string) => router.push(key === today ? path : `${path}?date=${key}`);
  return (
    <div className="flex flex-wrap items-end gap-2">
      <Button variant="outline" size="icon" onClick={() => go(addDays(date, -1))} aria-label="Previous day">
        <ChevronLeft aria-hidden />
      </Button>
      <div className="min-w-0 space-y-1">
        <Label htmlFor="board-day" className="sr-only">
          Day
        </Label>
        <Input id="board-day" type="date" value={date} onChange={(e) => e.currentTarget.value && go(e.currentTarget.value)} className="w-44 tabular" />
      </div>
      <Button variant="outline" size="icon" onClick={() => go(addDays(date, 1))} aria-label="Next day">
        <ChevronRight aria-hidden />
      </Button>
      {date !== today && (
        <Button variant="ghost" onClick={() => go(today)}>
          Back to today
        </Button>
      )}
    </div>
  );
}

export function CheckInButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const checkIn = async () => {
    setPending(true);
    try {
      await apiFetch(`/api/v1/appointments/${id}/status`, { method: "POST", json: { status: "arrived" } });
      toast.success(`${name} checked in`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Try again.");
    } finally {
      setPending(false);
    }
  };
  return (
    <Button size="sm" className="h-12 pointer-fine:h-9" onClick={checkIn} disabled={pending} aria-label={`Check in ${name}`}>
      {pending ? <Loader size="sm" label="Checking in" className="text-current" /> : <LogIn aria-hidden />}
      Check in
    </Button>
  );
}

export function AutoRefresh({ everyMs = 60_000 }: { everyMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, everyMs);
    return () => clearInterval(timer);
  }, [router, everyMs]);
  return null;
}
