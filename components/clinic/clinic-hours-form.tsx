"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FormMessage } from "@/components/auth/form-message";
import { OpeningHoursEditor } from "@/components/super-admin/clinics/opening-hours-editor";
import { normaliseHours, type OpeningHour } from "@/components/super-admin/clinics/types";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatCount } from "@/lib/format";
import { AffectedAppointmentsDialog } from "./affected-appointments-dialog";
import type { Affected, MyClinic, Strategy } from "./types";

// Weekly opening hours (C8). PUT /clinic/hours. If the new hours leave booked appointments
// outside, the backend answers 409 and the admin chooses to keep or cancel them before saving.

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

type Saved = { message: string; data: { affectedCount: number; cancelled: number; removedSlots: number } };

export function ClinicHoursForm({ clinic }: { clinic: MyClinic }) {
  const router = useRouter();
  const initial = normaliseHours(clinic.openingHours);
  const [hours, setHours] = useState<OpeningHour[]>(initial);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [affected, setAffected] = useState<Affected | null>(null);

  const invalidDays = hours.filter((row) => !row.isClosed && toMinutes(row.close) <= toMinutes(row.open)).map((row) => row.dayOfWeek);
  const dirty = JSON.stringify(hours) !== JSON.stringify(initial);

  const send = async (strategy?: Strategy) => {
    const result = await apiFetch<Saved>("/api/v1/clinic/hours", { method: "PUT", json: { openingHours: hours, ...(strategy && { strategy }) } });
    const { cancelled } = result.data;
    toast.success("Opening hours saved", {
      description: cancelled ? `${formatCount(cancelled)} ${cancelled === 1 ? "appointment" : "appointments"} cancelled and the patients told.` : undefined,
    });
    setSubmitted(false);
    router.refresh();
  };

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitted(true);
    if (invalidDays.length) {
      setError("Each open day needs a closing time after its opening time.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await send();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && err.data?.data) {
        setAffected(err.data.data as Affected);
      } else {
        setError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <OpeningHoursEditor value={hours} onChange={setHours} invalidDays={submitted ? invalidDays : []} hideLegend />
      <p className="text-sm text-muted-foreground">
        Times are clinic time. Patients can only book inside these hours. Booked appointments outside new hours are listed before anything is saved.
      </p>
      <FormMessage id="hours-form-message" error={error} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {dirty && (
          <Button
            type="button"
            variant="ghost"
            size="lg"
            onClick={() => {
              setHours(initial);
              setSubmitted(false);
              setError(null);
            }}
            disabled={pending}
          >
            Undo changes
          </Button>
        )}
        <Button type="submit" size="lg" disabled={pending || !dirty}>
          {pending && <Loader size="sm" label="Saving" className="text-current" />}
          Save opening hours
        </Button>
      </div>

      <AffectedAppointmentsDialog
        open={affected !== null}
        onOpenChange={(open) => !open && setAffected(null)}
        affected={affected}
        title="Some booked appointments fall outside the new hours"
        onChoose={async (strategy) => {
          try {
            await send(strategy);
          } catch (err) {
            throw new Error(err instanceof ApiError ? err.message : "We couldn't save the hours. Please try again.");
          }
        }}
      />
    </form>
  );
}
