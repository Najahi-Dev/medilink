import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";

// A patient scanned (or opened) their own appointment QR: show that appointment.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function PatientScannedPage({ params }: { params: Promise<{ code: string }> }) {
  await requireRole("patient");
  const { code } = await params;
  const result = /^[A-Za-z0-9]{6,40}$/.test(code) ? await apiGet<{ appointmentId: string }>(`scan/${code}`) : null;
  redirect(result?.ok ? `/patient/appointments/${result.body.data.appointmentId}` : "/patient/appointments");
}
