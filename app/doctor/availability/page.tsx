import type { Metadata } from "next";
import { WeeklySchedule, type WeeklyAvailability } from "@/components/doctor/availability/weekly-schedule";
import { BlockTimeForm } from "@/components/doctor/availability/block-time-form";
import { PageHeader } from "@/components/page-parts";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { CircleAlert } from "lucide-react";

export const metadata: Metadata = { title: "Availability - MediLink" };

export const instant = false;

export default async function AvailabilityPage() {
  await requireRole("doctor");
  const result = await apiGet<WeeklyAvailability>("availability/weekly/mine");

  if (!result.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title="Availability" description="Set when patients can book you." />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load your schedule</AlertTitle>
          <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Availability"
        description="Set when patients can book you, and block time for leave or other commitments."
      />
      <WeeklySchedule initial={result.body.data} />
      <BlockTimeForm today={result.body.data.today} />
    </div>
  );
}