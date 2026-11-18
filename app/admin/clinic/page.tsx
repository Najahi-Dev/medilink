import type { Metadata } from "next";
import { Building2, CalendarOff, CircleAlert, Clock, Contact } from "lucide-react";
import { ClinicClosures } from "@/components/clinic/clinic-closures";
import { ClinicContactForm } from "@/components/clinic/clinic-contact-form";
import { ClinicHoursForm } from "@/components/clinic/clinic-hours-form";
import type { MyClinic } from "@/components/clinic/types";
import { PageHeader } from "@/components/page-parts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { formatCount } from "@/lib/format";

export const metadata: Metadata = { title: "Clinic details - MediLink" };

// Clinic details & hours (C8): contact details and map pin, weekly opening hours, and closures.
// Data: GET /clinic; saves with PATCH /clinic, PUT /clinic/hours and /clinic/closures.

function Panel({ id, icon: Icon, title, description, children, className }: {
  id: string;
  icon: typeof Contact;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={id} className={`min-w-0 space-y-5 rounded-2xl border bg-card p-4 sm:p-6 ${className ?? ""}`}>
      <div>
        <h2 id={id} className="flex items-center gap-2 text-[1.375rem] font-semibold tracking-[-0.015em]">
          <Icon className="size-5 text-brand" aria-hidden />
          {title}
        </h2>
        {description && <p className="mt-1 max-w-[65ch] text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function ClinicDetailsPage() {
  await requireRole("clinic_admin");
  const result = await apiGet<MyClinic>("clinic");

  if (!result.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title="Clinic details" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load your clinic</AlertTitle>
          <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const clinic = result.body.data;
  const { counts } = clinic;

  return (
    <div className="space-y-6">
      <PageHeader title="Clinic details" description="What patients see about your clinic, when it's open and the days it's closed." />

      <section aria-labelledby="clinic-identity" className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border bg-card p-4 sm:p-6">
        <Building2 className="size-8 shrink-0 text-brand" aria-hidden />
        <div className="min-w-0 flex-1">
          <h2 id="clinic-identity" className="text-lg font-semibold tracking-[-0.01em] break-words">
            {clinic.name} <span className="font-mono text-sm font-normal text-muted-foreground">{clinic.code}</span>
          </h2>
          <p className="text-sm text-muted-foreground">
            Only a MediLink super admin can change the name, branch code or time zone ({clinic.timezone}).
          </p>
        </div>
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground" aria-label="At this clinic">
          <li>
            <span className="font-semibold text-foreground tabular">{formatCount(counts.doctors)}</span> {counts.doctors === 1 ? "doctor" : "doctors"}
          </li>
          <li>
            <span className="font-semibold text-foreground tabular">{formatCount(counts.reception)}</span> reception
          </li>
          <li>
            <span className="font-semibold text-foreground tabular">{formatCount(counts.services)}</span> {counts.services === 1 ? "service" : "services"}
          </li>
        </ul>
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Panel id="contact" icon={Contact} title="Contact and location" description="Shown to patients when they book and on appointment slips.">
          <ClinicContactForm clinic={clinic} />
        </Panel>

        <Panel id="hours" icon={Clock} title="Opening hours">
          <ClinicHoursForm clinic={clinic} />
        </Panel>
      </div>

      <Panel
        id="closures"
        icon={CalendarOff}
        title="Holidays and closures"
        description="Whole days the clinic is shut. Nobody can book them, and open time slots that day are removed."
      >
        <ClinicClosures clinic={clinic} />
      </Panel>
    </div>
  );
}
