import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/page-parts";
import { RegisterPatientForm } from "@/components/reception/register-patient-form";
import { requireRole } from "@/lib/auth/session";
import { param, type SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Register patient - MediLink" };

// Register a patient at the front desk (RC-2). ?search= carries what the desk searched for.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function RegisterPatientPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole("reception");
  const search = param(await searchParams, "search") ?? "";
  return (
    <div className="space-y-6">
      <Link href="/reception/patients" className="inline-flex h-12 items-center gap-1.5 rounded-lg text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring pointer-fine:h-9">
        <ArrowLeft className="size-4" aria-hidden />
        Patients
      </Link>
      <PageHeader title="Register a patient" description="For someone new to MediLink. The Patient ID is issued straight away and sent to their email and mobile." />
      <RegisterPatientForm search={search} />
    </div>
  );
}
