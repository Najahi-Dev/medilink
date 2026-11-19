import type { Metadata } from "next";
import { ScanIndex } from "@/components/scan/scan-index";

export const metadata: Metadata = { title: "Scan a booking - MediLink" };

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default function AdminScanPage() {
  return <ScanIndex base="/admin" role="clinic_admin" title="Scan a booking" purpose="Scan an appointment QR to see the booking and the patient." />;
}
