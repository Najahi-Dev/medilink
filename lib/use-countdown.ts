"use client";

import { useEffect, useState } from "react";

/**
 * Seconds left on a countdown that starts at `startedAt` (ms timestamp) and lasts `seconds`.
 * Returns 0 when there is no countdown. Used for "Resend code / ID" cooldowns.
 */
export function useCountdown(startedAt: number | null, seconds: number) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (startedAt === null) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);
  if (startedAt === null) return 0;
  if (now < startedAt) return seconds; // the first tick hasn't happened yet
  return Math.max(0, seconds - Math.floor((now - startedAt) / 1000));
}

/** 300 → "5:00", 59 → "0:59". */
export const formatCountdown = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
