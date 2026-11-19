"use client";

import { Menu } from "@base-ui/react/menu";
import { MessageSquareText } from "lucide-react";
import { cn } from "cn";

// Fixed quick replies for the front desk (RC-6). Picking one fills the composer, so it can be
// edited before sending. Base UI Menu: arrow keys, Escape, focus returns to the button.

export const QUICK_REPLIES = [
  { label: "Thanks, looking into it", body: "Thank you for your message. We're looking into this and will get back to you shortly." },
  { label: "Please call the clinic", body: "Thank you for reaching out. Please call the clinic so we can help you with this directly." },
  { label: "Booked for you", body: "We've booked your appointment. You'll get a confirmation with the date, time and doctor." },
  { label: "Bring your Patient ID", body: "Please bring your Patient ID or your NIC when you come to the clinic." },
  { label: "Running late", body: "The doctor is running a little late today. Thank you for your patience." },
  { label: "Resolved", body: "We've sorted this out. Reply here if there's anything else we can help with." },
];

export function QuickReplies({ onPick, className }: { onPick: (body: string) => void; className?: string }) {
  return (
    <Menu.Root>
      <Menu.Trigger
        className={cn(
          "inline-flex h-12 shrink-0 items-center gap-2 rounded-lg border border-border-strong bg-card px-3 text-sm font-medium pointer-fine:h-10",
          "hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-popup-open:bg-accent",
          className,
        )}
      >
        <MessageSquareText className="size-4 text-brand" aria-hidden />
        Quick reply
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="start" side="top" sideOffset={8} className="z-50">
          <Menu.Popup className="max-w-[min(22rem,calc(100vw-2rem))] min-w-56 rounded-xl border bg-popover p-1.5 text-popover-foreground shadow-lg outline-none origin-(--transform-origin) transition-[opacity,scale] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            {QUICK_REPLIES.map((r) => (
              <Menu.Item
                key={r.label}
                onClick={() => onPick(r.body)}
                className="flex min-h-12 w-full cursor-pointer flex-col justify-center rounded-lg px-3 py-1.5 outline-none select-none data-highlighted:bg-muted pointer-fine:min-h-10"
              >
                <span className="text-sm font-medium">{r.label}</span>
                <span className="line-clamp-1 text-xs text-muted-foreground">{r.body}</span>
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
