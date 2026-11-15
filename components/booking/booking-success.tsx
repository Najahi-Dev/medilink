"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { CalendarPlus, CircleCheck, MessageCircle, Smartphone } from "lucide-react";
import { cn } from "cn";
import { Button, buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/components/status-badge";
import { SLOT_MINUTES, type Doctor, type VisitType } from "@/lib/clinic-data";
import { downloadIcs, googleCalendarUrl, type CalendarEvent } from "@/lib/calendar-links";
import { formatLongDate, formatMinutes } from "@/lib/format";

export function BookingSuccess({
  reference,
  doctor,
  visitType,
  date,
  slot,
  phone,
  headingRef,
  onBookAnother,
}: {
  reference: string;
  doctor: Doctor;
  visitType: VisitType;
  date: Date;
  slot: number;
  phone: string;
  headingRef: React.Ref<HTMLHeadingElement>;
  onBookAnother: () => void;
}) {
  const [reminders, setReminders] = useState({ sms: true, whatsapp: false });
  const start = new Date(date);
  start.setHours(0, slot, 0, 0);
  const video = visitType === "video";
  const event: CalendarEvent = {
    title: `${doctor.specialty} appointment with ${doctor.name}`,
    start,
    durationMinutes: SLOT_MINUTES,
    location: video ? "Video consultation (link sent by SMS)" : `${doctor.clinic.name}, ${doctor.clinic.address}`,
    details: `Booking reference: ${reference}`,
  };

  return (
    <div className="mx-auto max-w-xl">
      <div className="text-center">
        <motion.div
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", bounce: 0.25, duration: 0.5 }}
          className="mx-auto flex size-16 items-center justify-center rounded-full bg-status-avail-bg text-status-avail-fg"
        >
          <CircleCheck className="size-9" aria-hidden />
        </motion.div>
        <h1 ref={headingRef} tabIndex={-1} className="mt-5 text-[1.75rem] leading-tight font-bold tracking-tight outline-none">
          You’re booked
        </h1>
        <p className="mt-2 text-muted-foreground">
          We’ve sent a confirmation to <span className="tabular font-medium text-foreground">{phone}</span>.
        </p>
      </div>

      <div className="mt-6 rounded-2xl border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusBadge status="confirmed" />
          {video && <StatusBadge status="video" />}
        </div>
        <p className="mt-4 font-heading text-lg font-semibold">{doctor.name}</p>
        <p className="tabular text-muted-foreground">
          {formatLongDate(date)}, {formatMinutes(slot)}
        </p>
        <p className="mt-4 text-sm text-muted-foreground">Booking reference</p>
        <p className="font-mono text-lg font-medium tracking-wide">{reference}</p>
      </div>

      <section className="mt-6" aria-labelledby="calendar-heading">
        <h2 id="calendar-heading" className="flex items-center gap-2 text-base font-semibold">
          <CalendarPlus className="size-5 text-brand" aria-hidden /> Add to calendar
        </h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <a
            href={googleCalendarUrl(event)}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-full")}
          >
            Google
          </a>
          <Button variant="outline" size="lg" className="w-full" onClick={() => downloadIcs(event, `appointment-${reference}.ics`)}>
            Apple
          </Button>
          <Button variant="outline" size="lg" className="w-full" onClick={() => downloadIcs(event, `appointment-${reference}.ics`)}>
            Outlook
          </Button>
        </div>
      </section>

      <fieldset className="mt-6">
        <legend className="text-base font-semibold">Reminders</legend>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {(
            [
              ["sms", "SMS reminder", Smartphone],
              ["whatsapp", "WhatsApp reminder", MessageCircle],
            ] as const
          ).map(([key, label, Icon]) => (
            <label
              key={key}
              className="flex h-12 cursor-pointer items-center gap-3 rounded-xl border border-border-strong bg-card px-4 has-checked:border-primary has-checked:bg-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
            >
              <Icon className="size-5 text-brand" aria-hidden />
              <span className="flex-1 text-sm font-medium">{label}</span>
              <input
                type="checkbox"
                checked={reminders[key]}
                onChange={(e) => setReminders({ ...reminders, [key]: e.target.checked })}
                className="size-5 accent-primary"
              />
            </label>
          ))}
        </div>
      </fieldset>

      <Button variant="ghost" size="lg" className="mt-8 w-full" onClick={onBookAnother}>
        Book another appointment
      </Button>
    </div>
  );
}
