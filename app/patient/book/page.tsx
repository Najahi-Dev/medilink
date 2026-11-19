import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, CircleAlert } from "lucide-react";
import { PageHeader } from "@/components/page-parts";
import { BookingWizard } from "@/components/patient/booking-wizard";
import type { DoctorProfile } from "@/components/patient/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { param, type SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Book an appointment - MediLink" };

// Booking (PT-3): ?doctor=<id> (required), optional &date=YYYY-MM-DD and &slot=<id> from a quick-book
// time. Without a doctor, start from Find a doctor.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

const ID = /^[a-f0-9]{24}$/i;

export default async function PatientBookPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole("patient");
  const params = await searchParams;
  const doctorId = param(params, "doctor");
  if (!doctorId || !ID.test(doctorId)) redirect("/patient/doctors");
  const result = await apiGet<DoctorProfile>(`patient/doctors/${doctorId}`);
  if (!result.ok) {
    return (
      <div className="space-y-6">
        <Link href="/patient/doctors" className="inline-flex h-12 items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline">
          <ArrowLeft className="size-4" aria-hidden />
          Find a doctor
        </Link>
        <PageHeader title="Book an appointment" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>This doctor isn&apos;t taking bookings right now</AlertTitle>
          <AlertDescription>Please choose another doctor.</AlertDescription>
        </Alert>
      </div>
    );
  }
  const date = param(params, "date");
  const slot = param(params, "slot");
  return (
    <div className="space-y-4">
      <Link href={`/patient/doctors/${doctorId}`} className="inline-flex h-12 items-center gap-1.5 rounded-lg text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring pointer-fine:h-9">
        <ArrowLeft className="size-4" aria-hidden />
        {result.body.data.name}
      </Link>
      <BookingWizard doctor={result.body.data} initialDate={date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null} initialSlot={slot && ID.test(slot) ? slot : null} />
    </div>
  );
}
