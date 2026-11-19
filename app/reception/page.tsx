import type { Metadata } from "next";
import { DayBoard } from "@/components/reception/day-board";
import type { SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Today - MediLink" };

// Reception day board (RC-1).
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default function ReceptionHome({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <DayBoard searchParams={searchParams} />;
}
