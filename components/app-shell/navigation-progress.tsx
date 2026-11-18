"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "cn";

// Thin progress bar across the top of the screen during page navigation.
//
// It starts when someone clicks an internal link, and keeps running while any route loading
// skeleton (<RouteLoading/>, rendered by loading.tsx) is on screen. It finishes when the new URL is
// in place and no skeleton is left. Next 16 shows loading.tsx instantly and swaps the URL straight
// away, so the URL alone can't tell us when the page has really arrived.

let clicked = false;
let skeletons = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const busy = () => clicked || skeletons > 0;

/** Mark that a page is still loading while this component is mounted (used by loading.tsx). */
export function useHoldNavigationProgress() {
  useEffect(() => {
    skeletons += 1;
    emit();
    return () => {
      skeletons -= 1;
      emit();
    };
  }, []);
}

function isInternalNavigation(event: MouseEvent): boolean {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  const anchor = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return false;
  const url = new URL(anchor.href, window.location.href);
  if (url.origin !== window.location.origin) return false;
  // API links (CSV exports) and same-page links don't navigate.
  if (url.pathname.startsWith("/api/")) return false;
  return url.pathname !== window.location.pathname || url.search !== window.location.search;
}

export function NavigationProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const loading = useSyncExternalStore(subscribe, busy, () => false);
  const [phase, setPhase] = useState<"idle" | "running" | "finishing">("idle");
  const finishTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const shown = useRef(false);

  // Start on internal link clicks.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!isInternalNavigation(event)) return;
      clicked = true;
      emit();
    };
    // Capture phase: Next's <Link> cancels the default action, so a bubbling listener would see
    // every link click as "already handled".
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // The URL changed: the click part is done (a skeleton may still hold the bar).
  useEffect(() => {
    if (!clicked) return;
    clicked = false;
    emit();
  }, [pathname, search]);

  // Safety net: never spin forever (e.g. a link to the page you're already on).
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => {
      clicked = false;
      emit();
    }, 15_000);
    return () => clearTimeout(timer);
  }, [loading]);

  useEffect(() => {
    clearTimeout(finishTimer.current);
    if (loading) {
      // Short navigations (< 120 ms) never show the bar, so it doesn't flicker.
      finishTimer.current = setTimeout(() => {
        shown.current = true;
        setPhase("running");
      }, 120);
    } else if (shown.current) {
      shown.current = false;
      finishTimer.current = setTimeout(() => setPhase("finishing"), 0);
      const idle = setTimeout(() => setPhase("idle"), 450);
      return () => {
        clearTimeout(finishTimer.current);
        clearTimeout(idle);
      };
    }
    return () => clearTimeout(finishTimer.current);
  }, [loading]);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-[env(safe-area-inset-top)] z-[100] h-[3px]">
      <div
        className={cn(
          "nav-progress h-full origin-left bg-primary",
          phase === "idle" && "opacity-0",
          phase === "running" && "nav-progress-running",
          phase === "finishing" && "nav-progress-finishing",
        )}
      />
    </div>
  );
}
