import type { Metadata } from "next";
import { PatientView } from "@/components/clinic/views/patient-view";

export const metadata: Metadata = { title: "Patient - MediLink" };

// One patient at the front desk (RC-2): details, visits, book, and Patient ID or contact changes.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default function ReceptionPatientPage({ params }: { params: Promise<{ id: string }> }) {
  return <PatientView params={params} base="/reception" role="reception" />;
}
