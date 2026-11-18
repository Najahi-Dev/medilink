import { Suspense } from "react";
import { cn } from "cn";
import { SiteHeader } from "@/components/site-header";
import { MaintenanceNotice } from "./maintenance-notice";

/**
 * Frame for sign-in screens: header, one centred card, optional links underneath.
 * `wide` gives longer forms (registration) room for two columns from tablet width up.
 */
export function AuthShell({
  children,
  footer,
  wide = false,
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <>
      <SiteHeader />
      <main className={cn("mx-auto w-full flex-1 px-4 py-8 sm:px-6 sm:py-14", wide ? "max-w-4xl" : "max-w-md")}>
        <MaintenanceNotice />
        <div className="rounded-2xl border bg-card p-5 shadow-sm sm:p-8">
          <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>{children}</Suspense>
        </div>
        {footer && <div className="mt-6 space-y-2 text-center text-sm text-muted-foreground">{footer}</div>}
      </main>
    </>
  );
}
