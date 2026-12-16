import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CircleAlert } from "lucide-react";
import { PageHeader } from "@/components/page-parts";
import { SupportThreadClient } from "@/components/patient/support-thread-client";
import type { TicketDetail } from "@/components/patient/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";

export const metadata: Metadata = { title: "Support request - MediLink" };

// One support request (PT-8): my message, the replies (the clinic's internal notes never show),
// a reply box while it's open, and a rating once it's resolved. GET /patient/tickets/:id.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function RequestPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("patient");
  const { id } = await params;
  const result = /^[a-f0-9]{24}$/i.test(id) ? await apiGet<TicketDetail>(`patient/tickets/${id}`) : null;
  const back = (
    <Link href="/patient/support" className="inline-flex h-12 items-center gap-1.5 rounded-lg text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring pointer-fine:h-9">
      <ArrowLeft className="size-4" aria-hidden />
      Support
    </Link>
  );
  if (!result?.ok) {
    return (
      <div className="space-y-6">
        {back}
        <PageHeader title="Support request" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t find this request</AlertTitle>
          <AlertDescription>Go back to Support and open it again.</AlertDescription>
        </Alert>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      {back}
      <SupportThreadClient initial={result.body.data} />
    </div>
  );
}
