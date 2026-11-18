import Link from "next/link";
import { cn } from "cn";

// "Users" / "Roles & permissions" switch for screen S5. Plain links (each tab is its own page),
// with aria-current on the open one.

const TABS = [
  { href: "/super-admin/users", label: "Users" },
  { href: "/super-admin/users/roles", label: "Roles & permissions" },
];

export function UsersTabs({ current }: { current: "/super-admin/users" | "/super-admin/users/roles" }) {
  return (
    <nav aria-label="Users and roles" className="-mx-4 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:px-0">
      <ul className="inline-flex gap-1 rounded-xl border bg-surface-subtle p-1">
        {TABS.map((tab) => {
          const active = tab.href === current;
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-12 items-center rounded-lg px-4 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50 pointer-fine:h-10",
                  active ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
