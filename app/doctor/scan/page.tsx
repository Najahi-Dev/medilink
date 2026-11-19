import type { Metadata } from "next";
import { ScanIndex } from "@/components/scan/scan-index";

export const metadata: Metadata = { title: "Scan a patient - MediLink" };

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default function DoctorScanPage() {
  return <ScanIndex base="/doctor" role="doctor" title="Scan a patient" purpose="Scan the patient's appointment QR to see their past medical history." />;
}
