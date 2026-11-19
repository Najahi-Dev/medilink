"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Popover } from "@base-ui/react/popover";
import { ArrowRight, Bell, BellOff, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Loader } from "@/components/ui/loader";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatDateTime } from "@/lib/format";

// Top-bar bell (A6): unread count, and a dropdown with the latest unread notifications, "Mark all
// as read" and a link to the full list. Opening an item marks it read and goes where it points
// (a request, a chat, appointments) when this role has that screen; otherwise to the full list.
// The count refreshes every minute while the tab is visible.

type Item = { _id: string; type: string; title: string; body: string; data?: Record<string, string>; createdAt: string };

const SHOWN = 6;
const POLL_MS = 60_000;

/** Where a notification leads, for the roles that have the matching screen. */
function targetOf(item: Item, home: string, all: string) {
  const d = item.data ?? {};
  if (home === "/patient") {
    if (d.ticketId) return `/patient/support/${d.ticketId}`;
    if (d.conversationId) return `/patient/messages?c=${d.conversationId}`;
    if (d.appointmentId) return `/patient/appointments/${d.appointmentId}`;
  }
  if (home === "/admin" || home === "/reception") {
    if (d.ticketId) return `${home}/${home === "/admin" ? "tickets" : "requests"}/${d.ticketId}`;
    if (d.conversationId) return `${home}/chat?c=${d.conversationId}`;
    if (d.appointmentId) return `${home}/appointments`;
  }
  return all;
}

export function NotificationBell({ initialCount, home }: { initialCount: number; home: string }) {
  const router = useRouter();
  const allHref = `${home}/notifications`;
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(initialCount);
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [marking, setMarking] = useState(false);

  const loadCount = useCallback(async () => {
    try {
      const result = await apiFetch<{ data: { notifications: number } }>("/api/v1/notifications/unread-count");
      setCount(result.data.notifications);
    } catch {
      // Keep the last known count; the next refresh tries again.
    }
  }, []);

  const loadItems = useCallback(async () => {
    setError(null);
    try {
      const result = await apiFetch<{ data: { items: Item[] } }>(`/api/v1/notifications?unread=true&limit=${SHOWN}&sortBy=createdAt&sortOrder=desc`);
      setItems(result.data.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't load your notifications.");
      setItems([]);
    }
  }, []);

  // A server render (navigation, router.refresh) brings a fresh count.
  useEffect(() => {
    const sync = setTimeout(() => setCount(initialCount), 0);
    return () => clearTimeout(sync);
  }, [initialCount]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void loadCount();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [loadCount]);

  const markAll = async () => {
    setMarking(true);
    try {
      await apiFetch("/api/v1/notifications/read-all", { method: "PATCH" });
      setItems([]);
      setCount(0);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "We couldn't update your notifications. Please try again.");
    } finally {
      setMarking(false);
    }
  };

  const openItem = (item: Item) => {
    setOpen(false);
    setCount((c) => Math.max(0, c - 1));
    // Mark read in the background; the destination page shows the details.
    void apiFetch(`/api/v1/notifications/${item._id}/read`, { method: "PATCH" }).then(() => router.refresh()).catch(() => {});
  };

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setItems(null);
          void loadItems();
          void loadCount();
        }
      }}
    >
      <Popover.Trigger
        className={cn(
          "relative flex size-12 items-center justify-center rounded-lg text-muted-foreground",
          "hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-popup-open:bg-muted data-popup-open:text-foreground",
        )}
        aria-label={count ? `Notifications, ${count} unread` : "Notifications"}
      >
        <Bell className="size-6" aria-hidden />
        {count > 0 && (
          <span
            aria-hidden
            className="tabular absolute top-1.5 right-1.5 flex min-w-5 items-center justify-center rounded-full border-2 border-card bg-primary px-1 text-xs leading-4 font-semibold text-primary-foreground"
          >
            {count > 99 ? "99+" : count}
          </span>
        )}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={8} collisionPadding={16} className="z-50">
          <Popover.Popup
            className={cn(
              "w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-lg outline-none",
              "origin-(--transform-origin) transition-[opacity,scale] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0",
            )}
          >
            <div className="flex items-center justify-between gap-2 border-b bg-surface-subtle px-4 py-2">
              <Popover.Title className="font-heading text-base font-semibold">Notifications</Popover.Title>
              <button
                type="button"
                onClick={markAll}
                disabled={marking || count === 0}
                className="inline-flex h-12 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-primary hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:text-muted-foreground disabled:hover:bg-transparent pointer-fine:h-9"
              >
                {marking ? <Loader size="sm" label="Updating" /> : <CheckCheck className="size-4" aria-hidden />}
                Mark all as read
              </button>
            </div>

            <div className="max-h-[min(24rem,60dvh)] overflow-y-auto" aria-live="polite" aria-busy={items === null}>
              {items === null ? (
                <div className="flex justify-center py-10">
                  <Loader size="sm" label="Loading notifications" />
                </div>
              ) : error ? (
                <p className="px-4 py-8 text-center text-sm text-status-canc-fg">{error}</p>
              ) : items.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
                  <BellOff className="size-8 text-muted-foreground" aria-hidden />
                  <p className="text-sm text-muted-foreground">No new notifications</p>
                </div>
              ) : (
                <ul className="divide-y">
                  {items.map((item) => (
                    <li key={item._id}>
                      <Link
                        href={targetOf(item, home, allHref)}
                        onClick={() => openItem(item)}
                        className="flex gap-3 px-4 py-3 outline-none hover:bg-accent focus-visible:bg-accent"
                      >
                        <span aria-hidden className="mt-1.5 size-2.5 shrink-0 rounded-full bg-primary" />
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold break-words">{item.title}</span>
                          <span className="line-clamp-2 block text-sm break-words text-muted-foreground">{item.body}</span>
                          <span className="mt-0.5 block text-xs text-muted-foreground tabular">{formatDateTime(item.createdAt)}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="border-t">
              <Link
                href={allHref}
                onClick={() => setOpen(false)}
                className="flex h-12 items-center justify-center gap-1.5 text-sm font-semibold text-primary hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              >
                View all notifications
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
