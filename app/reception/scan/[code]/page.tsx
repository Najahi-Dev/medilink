import type { Metadata } from "next";
import { DeskScanView } from "@/components/scan/desk-scan-view";

export const metadata: Metadata = { title: "Scanned booking - MediLink" };

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function ReceptionScannedPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <DeskScanView code={code} base="/reception" role="reception" />;
}
