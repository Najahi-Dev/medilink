"use client";

import { useSyncExternalStore } from "react";

let cached: number | null = null;
const subscribe = () => () => {};
const getSnapshot = () => (cached ??= Date.now());
const getServerSnapshot = () => null;

/**
 * The browser's current time, frozen for the session; `null` during SSR and hydration.
 * Reading the clock only on the client avoids timezone/hydration mismatches and keeps
 * time-dependent UI out of the Cache Components static shell.
 */
export function useNow() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
