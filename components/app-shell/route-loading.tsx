"use client";

import { Loader } from "@/components/ui/loader";
import { useHoldNavigationProgress } from "./navigation-progress";

// What a signed-in page shows while it loads (every role's loading.tsx): a shimmering outline of a
// typical screen (title, summary tiles, a main panel and rows) so the layout doesn't jump when the
// real page arrives. While it's on screen, the top progress bar keeps running.

const Block = ({ className }: { className: string }) => <div className={`skeleton ${className}`} />;

export function RouteLoading() {
  useHoldNavigationProgress();
  return (
    <div className="relative">
      {/* The indicator sits in the middle of the visible area (viewport minus header and page
          padding), on top of the skeleton, and stays there however tall the skeleton is. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-center" style={{ height: "calc(100dvh - 9rem)" }}>
        <div role="status" className="flex flex-col items-center gap-3 rounded-2xl border bg-card px-8 py-6 shadow-sm">
          <Loader size="md" label="Loading page" className="text-brand" />
          <span className="text-sm font-medium text-muted-foreground" aria-hidden>
            Loading…
          </span>
        </div>
      </div>

      <div aria-hidden className="space-y-6">
        <div className="space-y-2">
          <Block className="h-8 w-56 max-w-full rounded-lg" />
          <Block className="h-4 w-96 max-w-full rounded-md" />
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className={`space-y-3 rounded-xl border bg-card p-4 ${i > 3 ? "max-md:hidden" : ""}`}>
              <Block className="h-4 w-24 rounded-md" />
              <Block className="h-8 w-16 rounded-md" />
              <Block className="h-3 w-28 max-w-full rounded-md" />
            </div>
          ))}
        </div>

        <div className="grid gap-4 xl:grid-cols-3">
          <div className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6 xl:col-span-2">
            <Block className="h-5 w-48 rounded-md" />
            <Block className="h-48 w-full rounded-lg" />
          </div>
          <div className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
            <Block className="h-5 w-40 rounded-md" />
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="space-y-2">
                <Block className="h-4 w-full rounded-md" />
                <Block className="h-2 w-3/4 rounded-full" />
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border bg-card p-4 sm:p-6">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex items-center gap-4">
              <Block className="size-10 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2">
                <Block className="h-4 w-1/2 rounded-md" />
                <Block className="h-3 w-1/3 rounded-md" />
              </div>
              <Block className="h-4 w-16 shrink-0 rounded-md max-sm:hidden" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
