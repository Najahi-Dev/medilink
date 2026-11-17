"use client";

import * as React from "react";
import { Dialog as SheetPrimitive } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { overlayClass } from "@/components/ui/dialog";

// Side panel for details and edit forms (SA-0). A bottom sheet on phones (UI rules §3.2), a panel
// sliding in from the right from `md`. Built on the same Base UI dialog as <Dialog>.

const Sheet = SheetPrimitive.Root;
const SheetTrigger = SheetPrimitive.Trigger;
const SheetClose = SheetPrimitive.Close;

function SheetContent({
  title,
  description,
  children,
  footer,
  className,
  ...props
}: SheetPrimitive.Popup.Props & {
  title: React.ReactNode;
  description?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <SheetPrimitive.Portal>
      <SheetPrimitive.Backdrop className={overlayClass} />
      <SheetPrimitive.Popup
        className={cn(
          "fixed z-50 flex flex-col bg-popover text-popover-foreground shadow-lg outline-none",
          // Phones: bottom sheet
          "inset-x-0 bottom-0 max-h-[calc(100dvh-2rem)] rounded-t-2xl border-t pb-safe",
          "duration-200 ease-out data-open:animate-in data-open:slide-in-from-bottom-4 data-closed:animate-out data-closed:slide-out-to-bottom-4",
          // md+: right panel
          "md:inset-y-0 md:right-0 md:left-auto md:h-dvh md:max-h-none md:w-[min(32rem,100vw)] md:rounded-none md:border-t-0 md:border-l md:pb-0",
          "md:data-open:slide-in-from-bottom-0 md:data-open:slide-in-from-right-8 md:data-closed:slide-out-to-bottom-0 md:data-closed:slide-out-to-right-8",
          className,
        )}
        {...props}
      >
        <span aria-hidden className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-border-strong md:hidden" />
        <div className="flex shrink-0 items-start gap-3 border-b px-5 py-4 pt-[max(1rem,env(safe-area-inset-top))] md:px-6">
          <div className="min-w-0 flex-1">
            <SheetPrimitive.Title className="font-heading text-lg leading-snug font-semibold tracking-[-0.01em]">{title}</SheetPrimitive.Title>
            {description && <SheetPrimitive.Description className="mt-1 text-sm text-muted-foreground">{description}</SheetPrimitive.Description>}
          </div>
          <SheetPrimitive.Close render={<Button variant="ghost" size="icon" className="-mt-1 -mr-2 shrink-0" />}>
            <XIcon className="size-5" aria-hidden />
            <span className="sr-only">Close</span>
          </SheetPrimitive.Close>
        </div>
        <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-5 py-5 md:px-6">{children}</div>
        {footer && <div className="flex shrink-0 flex-col-reverse gap-2 border-t px-5 py-4 sm:flex-row sm:flex-wrap sm:justify-end md:px-6">{footer}</div>}
      </SheetPrimitive.Popup>
    </SheetPrimitive.Portal>
  );
}

export { Sheet, SheetClose, SheetContent, SheetTrigger };
