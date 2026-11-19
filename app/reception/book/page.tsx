import type { Metadata } from "next";
import Link from "next/link";
import { CircleAlert, MessagesSquare, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/page-parts";
import { BookingDesk } from "@/components/reception/booking-desk";
import type { BookingOptions } from "@/components/reception/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { param, type SearchParams } from "@/lib/url-state";

export const metadata: Metadata = { title: "Book appointment - MediLink" };

// Book at the front desk (RC-4). ?patient=<id> starts with that patient; ?conversation=<id> books
// from a patient chat. GET /clinic/booking-options, /clinic/patients/:id.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

const ID = /^[a-f0-9]{24}$/i;

export default async function BookPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireRole("reception");
  const params = await searchParams;
  const patientParam = param(params, "patient");
  const conversation = param(params, "conversation");
  const [options, patient] = await Promise.all([
    apiGet<BookingOptions>("clinic/booking-options"),
    patientParam && ID.test(patientParam) ? apiGet<{ id: string; name: string; patientId: string | null; mobile: string | null; isActive: boolean }>(`clinic/patients/${patientParam}`) : null,
  ]);

  if (!options.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title="Book an appointment" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load services and doctors</AlertTitle>
          <AlertDescription>{options.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const p = patient?.ok && patient.body.data.isActive ? patient.body.data : null;
  const conversationId = conversation && ID.test(conversation) && p ? conversation : null;
  return (
    <div className="space-y-6">
      <PageHeader title="Book an appointment" description="Walk-ins, phone calls and patients at the desk. The patient gets a confirmation by SMS and email." />
      {patientParam && !p && (
        <Alert variant="warning">
          <ShieldCheck aria-hidden />
          <AlertTitle>Confirm this patient first</AlertTitle>
          <AlertDescription>
            They haven&apos;t visited this clinic yet, or their account is deactivated.{" "}
            {ID.test(patientParam) && <Link href={`/reception/patients/${patientParam}/recovery`}>Check their NIC and date of birth</Link>}, or find them below.
          </AlertDescription>
        </Alert>
      )}
      {conversationId && (
        <Alert variant="info">
          <MessagesSquare aria-hidden />
          <AlertTitle>Booking from a chat</AlertTitle>
          <AlertDescription>The appointment is linked to the patient&apos;s chat.</AlertDescription>
        </Alert>
      )}
      <BookingDesk
        options={options.body.data}
        initialPatient={p ? { id: p.id, name: p.name, patientId: p.patientId, mobile: p.mobile, linked: true } : null}
        conversationId={conversationId}
      />
    </div>
  );
}
