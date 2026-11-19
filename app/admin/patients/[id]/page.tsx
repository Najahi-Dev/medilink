import type { Metadata } from "next";
import { PatientView } from "@/components/clinic/views/patient-view";

export const metadata: Metadata = { title: "Patient - MediLink" };

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default function PatientPage({ params }: { params: Promise<{ id: string }> }) {
  return <PatientView params={params} />;
}
