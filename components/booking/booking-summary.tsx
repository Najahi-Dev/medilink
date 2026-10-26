"use client";

import { CalendarClock, MapPin, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Doctor, VisitType } from "@/lib/clinic-data";
import { formatMinutes, formatMoney, formatShortDate } from "@/lib/format";

export type SummaryAction = {
  label: string;
  onClick?: () => void;
  /** Submits this form id instead of calling onClick. */
  form?: string;
  disabled?: boolean;
  cta?: boolean;
};

/**
 * Persistent booking summary: a sticky sidebar on desktop, and a sticky bottom bar on
 * phones/tablets that keeps the primary action in thumb reach (spec §4.3).
 */
export function BookingSummary({
  doctor,
  visitType,
  date,
  slot,
  action,
}: {
  doctor: Doctor;
  visitType: VisitType;
  date: Date | null;
  slot: number | null;
  action: SummaryAction;
}) {
  const fee = visitType === "video" ? doctor.videoFee : doctor.fee;
  const when = date && slot !== null ? `${formatShortDate(date)} · ${formatMinutes(slot)}` : null;

  const button = (className: string) => (
    <Button
      size="lg"
      variant={action.cta ? "cta" : "default"}
      className={className}
      disabled={action.disabled}
      type={action.form ? "submit" : "button"}
      form={action.form}
      onClick={action.onClick}
    >
      {action.label}
    </Button>
  );

  return (
    <>
      <aside aria-label="Booking summary" className="hidden lg:sticky lg:top-6 lg:block">
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="text-lg font-semibold">Your appointment</h2>
          <div className="mt-4 space-y-3 text-sm">
            <div className="flex gap-3">
              <CalendarClock className="size-5 shrink-0 text-brand" aria-hidden />
              <div>
                <p className="sr-only">Date and time</p>
                <p className="tabular font-medium">{when ?? "Pick a date and time"}</p>
              </div>
            </div>
            <div className="flex gap-3">
              {visitType === "video" ? (
                <Video className="size-5 shrink-0 text-brand" aria-hidden />
              ) : (
                <MapPin className="size-5 shrink-0 text-brand" aria-hidden />
              )}
              <div>
                <p className="sr-only">Location</p>
                <p className="font-medium">
                  {visitType === "video" ? "Video consultation" : doctor.clinic.name}
                </p>
                {visitType === "clinic" && <p className="text-muted-foreground">{doctor.clinic.address}</p>}
              </div>
            </div>
            <div className="flex items-baseline justify-between border-t pt-3">
              <p className="text-muted-foreground">Consultation fee</p>
              <p className="tabular text-base font-semibold">{formatMoney(fee)}</p>
            </div>
          </div>
          {button("mt-5 w-full")}
        </div>
      </aside>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 px-4 pt-3 pb-safe shadow-[0_-4px_16px_rgb(15_23_42/0.06)] backdrop-blur sm:px-6 lg:hidden">
        <div className="mx-auto flex max-w-3xl flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-baseline justify-between gap-3 text-sm" aria-live="polite">
            <span className="tabular truncate font-medium">{when ?? "Pick a date and time"}</span>
            <span className="tabular shrink-0 font-semibold">{formatMoney(fee)}</span>
          </div>
          {button("w-full sm:w-auto sm:min-w-48")}
        </div>
      </div>
    </>
  );
}
