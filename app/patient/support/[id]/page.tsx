import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CircleAlert, Star } from "lucide-react";
import { cn } from "cn";
import { PageHeader } from "@/components/page-parts";
import { RequestStatus } from "@/components/patient/request-status";
import { RateAnswer, RequestReply } from "@/components/patient/support-forms";
import { REQUEST_TYPE, type TicketDetail } from "@/components/patient/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { formatDateTime } from "@/lib/format";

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
  const t = result.body.data;
  const finished = ["resolved", "closed"].includes(t.status);
  return (
    <div className="space-y-6">
      {back}
      <PageHeader
        title={t.subject}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <RequestStatus status={t.status} />
            <span>
              {REQUEST_TYPE[t.type]}
              {t.clinic ? ` to ${t.clinic.name}` : " to MediLink"}
            </span>
            {t.reference && <span className="font-mono text-sm">{t.reference}</span>}
          </span>
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <ol className="min-w-0 space-y-3" aria-label="Messages">
          <li className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-brand-soft px-4 py-3">
            <p className="text-xs font-semibold text-muted-foreground">
              You · <span className="tabular">{formatDateTime(t.createdAt)}</span>
            </p>
            <p className="mt-0.5 whitespace-pre-line break-words">{t.description}</p>
          </li>
          {t.messages.map((m) => (
            <li key={m.id} className={cn("max-w-[85%] rounded-2xl px-4 py-3", m.fromMe ? "ml-auto rounded-tr-sm bg-brand-soft" : "rounded-tl-sm border bg-card")}>
              <p className="text-xs font-semibold text-muted-foreground">
                {m.author} · <span className="tabular">{formatDateTime(m.at)}</span>
              </p>
              <p className="mt-0.5 whitespace-pre-line break-words">{m.body}</p>
            </li>
          ))}
          {!t.messages.some((m) => !m.fromMe) && <li className="text-sm text-muted-foreground">We&apos;ve received your request. You&apos;ll get a notification when someone replies.</li>}
        </ol>
        <aside className="space-y-4">
          {t.status !== "closed" && (
            <section className="rounded-2xl border bg-card p-4 sm:p-6">
              <RequestReply id={t.id} />
              {finished && <p className="mt-2 text-sm text-muted-foreground">This request is resolved. Replying lets the team know you still need help.</p>}
            </section>
          )}
          {t.status === "closed" && <p className="rounded-2xl border bg-card p-4 text-sm text-muted-foreground">This request is closed. Send a new request if you need anything else.</p>}
          {finished && (
            <section aria-labelledby="rate" className="space-y-3 rounded-2xl border bg-card p-4 sm:p-6">
              <h2 id="rate" className="flex items-center gap-2 font-semibold">
                <Star className="size-5 text-brand" aria-hidden />
                Rate the answer
              </h2>
              {t.feedback ? (
                <p className="text-sm">
                  You rated it <span className="font-semibold tabular">{t.feedback.rating} out of 5</span>. Thank you.
                </p>
              ) : (
                <RateAnswer id={t.id} />
              )}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
