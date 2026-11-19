import { Suspense } from "react";
import { cn } from "cn";
import { SiteHeader } from "@/components/site-header";
import { MaintenanceNotice } from "./maintenance-notice";

/**
 * Frame for sign-in screens: header, one centred card, optional links underneath.
 * `wide` gives longer forms (registration) room for two columns from tablet width up.
 * `aside` adds a brand panel beside the card from lg up (hidden on smaller screens, where the
 * card alone keeps sign-in short).
 */
export function AuthShell({
  children,
  footer,
  wide = false,
  aside,
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
  aside?: React.ReactNode;
}) {
  const card = (
    <>
      <div className="rounded-2xl border bg-card p-5 shadow-sm sm:p-8">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>{children}</Suspense>
      </div>
      {footer && <div className="mt-6 space-y-2 text-center text-sm text-muted-foreground">{footer}</div>}
    </>
  );
  if (aside) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-16">
          <div className="mx-auto max-w-md lg:max-w-none">
            <MaintenanceNotice />
          </div>
          <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_28rem] xl:gap-20">
            <div className="hidden lg:block">{aside}</div>
            <div className="mx-auto w-full max-w-md lg:max-w-none">{card}</div>
          </div>
        </main>
      </>
    );
  }
  return (
    <>
      <SiteHeader />
      <main className={cn("mx-auto w-full flex-1 px-4 py-8 sm:px-6 sm:py-14", wide ? "max-w-4xl" : "max-w-md")}>
        <MaintenanceNotice />
        {card}
      </main>
    </>
  );
}
