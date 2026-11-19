import Link from "next/link";
import { BellOff, CircleAlert } from "lucide-react";
import { cn } from "cn";
import { Pagination } from "@/components/admin/data-table";
import { EmptyState, PageHeader } from "@/components/page-parts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ROLE_HOME } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/session";
import { apiGet, type Paginated } from "@/lib/backend/api";
import { formatCount, formatDateTime } from "@/lib/format";
import type { Role } from "@/lib/types";
import { hrefWith, param, type SearchParams } from "@/lib/url-state";
import { MarkAllReadButton, MarkReadButton } from "./notification-actions";

// Notifications for any signed-in role (C15 for clinic admins): newest first, an All / Unread
// switch kept in the URL, and mark one or all as read. Data: GET /notifications.

type Notification = {
  _id: string;
  type: string;
  title: string;
  body: string;
  readAt?: string | null;
  createdAt: string;
  data?: { appointmentId?: string; ticketId?: string; conversationId?: string };
};

const notificationHref = (role: Role, notification: Notification) => {
  const home = ROLE_HOME[role];
  if (notification.data?.appointmentId) {
    return role === "doctor"
      ? `/doctor/appointments/${notification.data.appointmentId}`
      : `${home}/appointments`;
  }
  if (notification.data?.ticketId) {
    if (role === "patient") return `/patient/support/${notification.data.ticketId}`;
    if (role === "clinic_admin") return `/admin/tickets/${notification.data.ticketId}`;
    if (role === "reception") return `/reception/requests/${notification.data.ticketId}`;
  }
  if (notification.data?.conversationId) {
    if (role === "patient") return `/patient/messages?c=${notification.data.conversationId}`;
    if (role === "clinic_admin") return `/admin/chat?c=${notification.data.conversationId}`;
    if (role === "reception") return `/reception/chat?c=${notification.data.conversationId}`;
  }
  return `${home}/notifications`;
};

export async function NotificationsPage({ role, searchParams }: { role: Role; searchParams: SearchParams }) {
  await requireRole(role);
  const path = `${ROLE_HOME[role]}/notifications`;
  const unreadOnly = param(searchParams, "show") === "unread";
  const page = Math.max(1, Number(param(searchParams, "page")) || 1);
  const query = new URLSearchParams({
    page: String(page),
    limit: "20",
    sortBy: "createdAt",
    sortOrder: "desc",
    ...(unreadOnly ? { unread: "true" } : {}),
  });
  const [list, unread] = await Promise.all([
    apiGet<Paginated<Notification>>(`notifications?${query}`),
    apiGet<{ notifications: number }>("notifications/unread-count"),
  ]);
  const unreadCount = unread.ok ? unread.body.data.notifications : 0;

  const tab = (label: string, active: boolean, href: string) => (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex h-12 items-center rounded-full border px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-fine:h-10",
        active ? "border-2 border-primary bg-brand-soft text-primary" : "border-border-strong bg-card hover:bg-accent",
      )}
    >
      {label}
    </Link>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description={unreadCount ? `${formatCount(unreadCount)} unread` : "You're all caught up."}
        actions={<MarkAllReadButton disabled={!unreadCount} />}
      />

      <nav aria-label="Show" className="flex flex-wrap gap-2">
        {tab("All", !unreadOnly, path)}
        {tab(unreadCount ? `Unread (${formatCount(unreadCount)})` : "Unread", unreadOnly, `${path}?show=unread`)}
      </nav>

      {!list.ok ? (
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load your notifications</AlertTitle>
          <AlertDescription>{list.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      ) : list.body.data.items.length === 0 ? (
        <EmptyState
          icon={BellOff}
          title={unreadOnly ? "No unread notifications." : "No notifications yet. Updates about appointments and requests will appear here."}
        />
      ) : (
        <>
          <ul className="divide-y rounded-2xl border bg-card">
            {list.body.data.items.map((n) => {
              const isUnread = !n.readAt;
              return (
                <li key={n._id} className={cn("flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:gap-4 sm:p-5", isUnread && "bg-accent/60")}>
                  <Link
                    href={notificationHref(role, n)}
                    className="flex min-w-0 flex-1 gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                  <span className="flex min-w-0 flex-1 gap-3">
                    <span aria-hidden className={cn("mt-2 size-2.5 shrink-0 rounded-full", isUnread ? "bg-primary" : "border border-border-strong")} />
                    <span className="min-w-0">
                      <span className="block font-semibold break-words">
                        {n.title}
                        {isUnread && <span className="sr-only"> (unread)</span>}
                      </span>
                      <span className="mt-0.5 block max-w-[70ch] break-words text-muted-foreground">{n.body}</span>
                      <span className="mt-1 block text-sm text-muted-foreground tabular">{formatDateTime(n.createdAt)}</span>
                    </span>
                  </span>
                  </Link>
                  {isUnread && (
                    <span className="pl-5.5 sm:pl-0">
                      <MarkReadButton id={n._id} title={n.title} />
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          <Pagination
            page={list.body.data.pagination.page}
            pages={list.body.data.pagination.pages}
            total={list.body.data.pagination.total}
            limit={list.body.data.pagination.limit}
            pageHref={(p) => hrefWith(path, searchParams, { page: p > 1 ? p : null })}
          />
        </>
      )}
    </div>
  );
}
