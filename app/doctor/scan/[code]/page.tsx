import type { Metadata } from "next";
import { DoctorScanView } from "@/components/scan/doctor-scan-view";

export const metadata: Metadata = { title: "Patient history - MediLink" };

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function DoctorScannedPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <DoctorScanView code={code} />;
}
