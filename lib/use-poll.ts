"use client";

import { useEffect, useRef } from "react";

// Quiet AJAX polling while the tab is visible: guards against overlapping requests and refreshes
// immediately when the user switches back to the tab or reconnects.

export function usePoll(fn: () => Promise<void> | void, intervalMs = 5000, enabled = true) {
  const fnRef = useRef(fn);
  const inFlight = useRef(false);

  useEffect(() => {
    fnRef.current = fn;
  });

  useEffect(() => {
    if (!enabled) return;
    let active = true;

    const run = async () => {
      if (!active || inFlight.current || document.visibilityState !== "visible") return;
      inFlight.current = true;
      try {
        await fnRef.current();
      } finally {
        inFlight.current = false;
      }
    };

    const timer = setInterval(() => {
      void run();
    }, intervalMs);

    const onWake = () => {
      if (document.visibilityState === "visible") void run();
    };

    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("online", onWake);

    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("online", onWake);
    };
  }, [intervalMs, enabled]);
}
