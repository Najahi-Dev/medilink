import { CircleAlert } from "lucide-react";
import { TicketsListClient } from "@/components/clinic/support/tickets-list-client";
import type { TicketsResponse } from "@/components/clinic/support/types";
import { PageHeader } from "@/components/page-parts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import type { Role } from "@/lib/types";
import { apiGet, listQuery } from "@/lib/backend/api";
import { param, type SearchParams } from "@/lib/url-state";

// Complaints, inquiries and feedback (C11): open work first by priority, filters in the URL, the
// patients' feedback summary, and a page per request for the thread and triage. GET /clinic/tickets.

const KEYS = ["view", "type", "priority", "assignedTo", "search", "page"];

/** Shared by /admin and /reception: `base` is the area's path, `role` the role that may open it. */
export async function TicketsView({ searchParams, base = "/admin", seg = "tickets", role = "clinic_admin" }: { searchParams: Promise<SearchParams>; base?: string; seg?: string; role?: Role }) {
  await requireRole(role);
  const path = `${base}/${seg}`;
  const params = await searchParams;
  const view = param(params, "view") ?? "open";
  const apiQuery = listQuery({ ...params, view, limit: "25" }, [...KEYS, "limit"]);
  const result = await apiGet<TicketsResponse>(`clinic/tickets${apiQuery}`);
  const filtered = ["type", "priority", "assignedTo", "search"].some((k) => param(params, k));

  if (!result.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title="Complaints and inquiries" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load requests</AlertTitle>
          <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <TicketsListClient
      initial={result.body.data}
      apiQuery={apiQuery}
      path={path}
      view={view}
      filtered={filtered}
      params={params}
    />
  );
}
