"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ChevronRight, LifeBuoy } from "lucide-react";
import { EmptyState } from "@/components/page-parts";
import { apiFetch } from "@/lib/api/client";
import { formatCount, formatDateTime } from "@/lib/format";
import { usePoll } from "@/lib/use-poll";
import { RequestStatus } from "./request-status";
import { REQUEST_TYPE, type TicketRow } from "./types";

// Live list of the patient's support requests and complaints: polls GET /patient/tickets every
// few seconds via AJAX so status updates and clinic replies appear automatically.

const POLL_MS = 5000;

export function SupportListClient({ initialItems }: { initialItems: TicketRow[] }) {
  const [live, setLive] = useState<{ source: TicketRow[]; data: TicketRow[] } | null>(null);
  const items = live?.source === initialItems ? live.data : initialItems;

  const refresh = useCallback(async () => {
    try {
      const r = await apiFetch<{ data: { items: TicketRow[] } }>("/api/v1/patient/tickets");
      setLive((prev) => {
        const current = prev?.source === initialItems ? prev.data : initialItems;
        return JSON.stringify(current) === JSON.stringify(r.data.items) ? prev : { source: initialItems, data: r.data.items };
      });
    } catch {
      // Quietly retry on the next poll.
    }
  }, [initialItems]);

  usePoll(refresh, POLL_MS);

  if (!items.length) {
    return <EmptyState icon={LifeBuoy} title="No requests yet." />;
  }

  return (
    <ul className="divide-y rounded-2xl border bg-card">
      {items.map((t) => (
        <li key={t.id}>
          <Link href={`/patient/support/${t.id}`} className="flex gap-3 px-4 py-3 hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
            <span className="min-w-0 flex-1">
              <span className="block font-medium break-words">{t.subject}</span>
              <span className="block text-sm text-muted-foreground">
                {REQUEST_TYPE[t.type]}
                {t.clinic && ` · ${t.clinic}`}
                {t.reference && <span className="font-mono text-xs"> · {t.reference}</span>}
              </span>
              <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <RequestStatus status={t.status} />
                <span className="tabular">Updated {formatDateTime(t.updatedAt)}</span>
                {t.replies > 0 && (
                  <span className="tabular">
                    {formatCount(t.replies)} {t.replies === 1 ? "reply" : "replies"}
                  </span>
                )}
              </span>
            </span>
            <ChevronRight className="size-5 shrink-0 self-center text-muted-foreground" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
