import type { Metadata } from "next";
import { ScanIndex } from "@/components/scan/scan-index";

export const metadata: Metadata = { title: "Scan a booking - MediLink" };

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default function ReceptionScanPage() {
  return <ScanIndex base="/reception" role="reception" title="Scan a booking" purpose="Scan the QR on the patient's phone, slip or invoice to check them in and see their booking." />;
}
