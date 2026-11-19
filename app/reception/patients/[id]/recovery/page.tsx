import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/page-parts";
import { DeskRecovery } from "@/components/reception/desk-recovery";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";

export const metadata: Metadata = { title: "Patient ID and contact - MediLink" };

// Patient ID recovery and contact changes at the desk (RC-3). A patient from another clinic isn't
// readable here yet (404) until their identity is confirmed, which links them to this clinic.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function RecoveryPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("reception");
  const { id } = await params;
  const valid = /^[a-f0-9]{24}$/i.test(id);
  const known = valid ? await apiGet<{ name: string }>(`clinic/patients/${id}`) : null;
  const name = known?.ok ? known.body.data.name : null;
  return (
    <div className="space-y-6">
      <Link
        href={name ? `/reception/patients/${id}` : "/reception/patients"}
        className="inline-flex h-12 items-center gap-1.5 rounded-lg text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring pointer-fine:h-9"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {name ? `Back to ${name}` : "Patients"}
      </Link>
      <PageHeader title="Patient ID and contact details" description={name ? `For ${name}.` : "Confirm the patient's identity first to see their details."} />
      {valid ? <DeskRecovery patientId={id} /> : <p className="text-muted-foreground">This link isn&apos;t valid. Find the patient again from Patients.</p>}
    </div>
  );
}
