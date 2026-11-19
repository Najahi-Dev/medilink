"use client";

import { Menu } from "@base-ui/react/menu";
import { CalendarPlus, Download, ExternalLink } from "lucide-react";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";
import { downloadIcs, googleCalendarUrl, type CalendarEvent } from "@/lib/calendar-links";

// Add an appointment to the patient's calendar: Google (link) or a .ics file for Apple Calendar
// and Outlook. Built in the click handler, so nothing time-related runs during render.

type Props = { title: string; startsAt: string; endsAt: string | null; location: string; details: string; reference: string; className?: string };

export function AddToCalendar({ title, startsAt, endsAt, location, details, reference, className }: Props) {
  const event = (): CalendarEvent => {
    const start = new Date(startsAt);
    const minutes = endsAt ? Math.max(5, Math.round((new Date(endsAt).getTime() - start.getTime()) / 60_000)) : 30;
    return { title, start, durationMinutes: minutes, location, details };
  };
  const item = "flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-base outline-none select-none data-highlighted:bg-muted pointer-fine:min-h-10 pointer-fine:text-sm";
  return (
    <Menu.Root>
      <Menu.Trigger className={cn(buttonVariants({ variant: "outline" }), className)}>
        <CalendarPlus aria-hidden />
        Add to calendar
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="start" sideOffset={8} className="z-50">
          <Menu.Popup className="min-w-56 rounded-xl border bg-popover p-1.5 text-popover-foreground shadow-lg outline-none origin-(--transform-origin) transition-[opacity,scale] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <Menu.Item className={item} onClick={() => window.open(googleCalendarUrl(event()), "_blank", "noopener,noreferrer")}>
              <ExternalLink className="size-5 text-brand" aria-hidden />
              Google Calendar
            </Menu.Item>
            <Menu.Item className={item} onClick={() => downloadIcs(event(), `appointment-${reference}.ics`)}>
              <Download className="size-5 text-brand" aria-hidden />
              Apple Calendar or Outlook
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
