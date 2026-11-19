"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { cn } from "cn";
import type { Role } from "@/lib/types";
import { BOTTOM_TABS, OPEN_MENU_EVENT, TABS_HIDDEN_ON, type BottomTab } from "./nav-config";

// Phone-style bottom tab bar below lg, for every signed-in role: the four or five places that
// person goes most, in the thumb zone. Staff roles end with "More", which opens the full menu
// drawer (MobileNav). Hidden on screens that have their own bottom action bar.

export function BottomTabs({ role }: { role: Role }) {
  return (
    <Suspense fallback={<Tabs role={role} pathname={null} />}>
      <ActiveTabs role={role} />
    </Suspense>
  );
}

function ActiveTabs({ role }: { role: Role }) {
  const pathname = usePathname();
  if (TABS_HIDDEN_ON.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`) || pathname.startsWith(`${prefix}?`))) return null;
  return <Tabs role={role} pathname={pathname} />;
}

/** The tab for this path: exact match, else the longest matching prefix (the home tab only matches exactly). */
function activeTab(tabs: BottomTab[], pathname: string | null) {
  if (!pathname) return null;
  const home = tabs[0]?.href;
  return (
    tabs
      .filter((t) => pathname === t.href || (t.href !== home && pathname.startsWith(`${t.href}/`)) || t.also?.some((p) => pathname === p || pathname.startsWith(`${p}/`)))
      .sort((a, b) => b.href.length - a.href.length)[0]?.href ?? null
  );
}

// Active tab: the icon in a solid primary circle (white icon, 5.9:1) and a bold label in
// primary-strong. Shape + weight + colour, so it never relies on colour alone.
const tabClass = (current: boolean) =>
  cn(
    "flex min-h-16 w-full flex-col items-center justify-center gap-1 px-1 pt-1 text-xs focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
    current ? "font-bold text-primary-strong" : "font-medium text-muted-foreground hover:text-foreground",
  );

function TabIcon({ icon: Icon, current }: { icon: BottomTab["icon"]; current: boolean }) {
  return (
    <span
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full transition-[background-color,color,box-shadow] duration-200 ease-out motion-reduce:transition-none",
        current && "bg-primary text-primary-foreground shadow-sm",
      )}
    >
      <Icon className="size-5" strokeWidth={current ? 2.25 : 2} aria-hidden />
    </span>
  );
}

function Tabs({ role, pathname }: { role: Role; pathname: string | null }) {
  const config = BOTTOM_TABS[role];
  const active = activeTab(config.tabs, pathname);
  // "More" lights up when the current page isn't one of the tabs.
  const moreCurrent = config.more && pathname !== null && active === null;
  const columns = config.tabs.length + (config.more ? 1 : 0);
  return (
    <nav aria-label="Quick navigation" className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 pb-safe shadow-[0_-4px_16px_rgb(15_23_42/0.06)] backdrop-blur supports-[backdrop-filter]:bg-card/85 lg:hidden print:hidden">
      <ul className="mx-auto grid max-w-xl" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {config.tabs.map(({ href, label, icon }) => {
          const current = active === href;
          return (
            <li key={href} className="min-w-0">
              <Link href={href} aria-current={current ? "page" : undefined} className={tabClass(current)}>
                <TabIcon icon={icon} current={current} />
                <span className="max-w-full truncate">{label}</span>
              </Link>
            </li>
          );
        })}
        {config.more && (
          <li className="min-w-0">
            <button
              type="button"
              aria-haspopup="dialog"
              aria-label={moreCurrent ? "More (current section), open the full menu" : "More, open the full menu"}
              onClick={() => window.dispatchEvent(new Event(OPEN_MENU_EVENT))}
              className={tabClass(Boolean(moreCurrent))}
            >
              <TabIcon icon={Menu} current={Boolean(moreCurrent)} />
              <span>More</span>
            </button>
          </li>
        )}
      </ul>
    </nav>
  );
}
