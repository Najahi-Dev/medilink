import type { Metadata } from "next";
import { WeeklySchedule } from "@/components/doctor/availability/weekly-schedule";
import { PageHeader } from "@/components/page-parts";

export const metadata: Metadata = { title: "Availability - MediLink" };

export default function AvailabilityPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Availability"
        description="Set when patients can book you, and block time for leave or other commitments."
      />
      <WeeklySchedule />
    </div>
  );
}