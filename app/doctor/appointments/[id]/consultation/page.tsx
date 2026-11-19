import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/page-parts";
import { ConsultationForm } from "@/components/doctor/appointments/consultation-form";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";

export const metadata: Metadata = { title: "Consultation - MediLink" };
export const instant = false;

type Detail = {
  appointment: {
    _id: string;
    bookingReference: string | null;
    startsAt: string;
    endsAt: string | null;
    consultationType: "in_person" | "online";
    reason: string | null;
    status: "pending" | "confirmed" | "arrived" | "in_progress" | "completed" | "cancelled" | "no_show" | "rescheduled";
    patientId: { name: string; patientId: string | null } | null;
    serviceId: { name: string } | null;
  };
  consultation: {
    diagnosis: string | null;
    notes: string | null;
    prescriptions: { medicine: string; dosage: string; frequency: string; duration: string; instructions: string }[];
    followUpAt: string | null;
    status: "draft" | "submitted";
  } | null;
};

export default async function DoctorConsultationPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("doctor");
  const { id } = await params;
  const result = await apiGet<Detail>(`appointments/doctor/mine/${id}`);

  if (!result.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title="Consultation information" />
        <div role="alert" className="rounded-xl border border-status-canc-border bg-status-canc-bg p-4 text-sm text-status-canc-fg">
          {result.body.message || "We couldn't load this consultation."}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link href={`/doctor/appointments/${id}`} className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "w-fit")}>
        <ArrowLeft aria-hidden />
        Appointment
      </Link>
      <ConsultationForm appointmentId={id} initial={result.body.data} />
    </div>
  );
}
