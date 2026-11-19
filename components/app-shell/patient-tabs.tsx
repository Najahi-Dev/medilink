"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, House, MessagesSquare, Search, UserRound } from "lucide-react";
import { cn } from "cn";

// Patient bottom tabs below lg (PT-0): the five places a patient goes most, in the thumb zone.
// Hidden on the booking flow, which has its own bottom action bar.

const TABS = [
  { href: "/patient", label: "Home", icon: House },
  { href: "/patient/doctors", label: "Doctors", icon: Search },
  { href: "/patient/appointments", label: "Visits", icon: CalendarDays },
  { href: "/patient/messages", label: "Messages", icon: MessagesSquare },
  { href: "/patient/profile", label: "Profile", icon: UserRound },
];

export function PatientTabs() {
  return (
    <Suspense fallback={<Tabs pathname={null} />}>
      <ActiveTabs />
    </Suspense>
  );
}

function ActiveTabs() {
  const pathname = usePathname();
  if (pathname.startsWith("/patient/book")) return null;
  return <Tabs pathname={pathname} />;
}

function Tabs({ pathname }: { pathname: string | null }) {
  const active = pathname
    ? (TABS.filter((t) => pathname === t.href || (t.href !== "/patient" && pathname.startsWith(`${t.href}/`)) || (t.href === "/patient/doctors" && pathname.startsWith("/patient/book")))
        .sort((a, b) => b.href.length - a.href.length)[0]?.href ?? null)
    : null;
  return (
    <nav aria-label="Tabs" className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 pb-safe shadow-[0_-4px_16px_rgb(15_23_42/0.06)] backdrop-blur supports-[backdrop-filter]:bg-card/85 lg:hidden print:hidden">
      <ul className="mx-auto grid max-w-xl grid-cols-5">
        {TABS.map(({ href, label, icon: Icon }) => {
          const current = active === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-xs font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                  current ? "font-semibold text-primary-strong" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span className={cn("flex h-7 w-12 items-center justify-center rounded-full", current && "bg-brand/20")}>
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="max-w-full truncate">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
