"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";
import type { Role } from "@/lib/types";
import { NAV, activeItem } from "./nav-config";

type Props = { role: Role; onNavigate?: () => void };

/**
 * Links render in the static shell; only the "current page" highlight waits for the URL
 * (usePathname is runtime data on dynamic routes under Cache Components).
 */
export function NavLinks(props: Props) {
  return (
    <Suspense fallback={<NavList {...props} activeHref={undefined} />}>
      <ActiveNavList {...props} />
    </Suspense>
  );
}

function ActiveNavList(props: Props) {
  const pathname = usePathname();
  return <NavList {...props} activeHref={activeItem(props.role, pathname)?.href} />;
}

function NavList({ role, onNavigate, activeHref }: Props & { activeHref: string | undefined }) {
  return (
    <ul className="space-y-1">
      {NAV[role].map(({ href, label, icon: Icon }) => {
        const current = activeHref === href;
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={current ? "page" : undefined}
              className={cn(
                "flex h-12 items-center gap-3 rounded-lg px-3 text-base font-medium text-muted-foreground transition-colors pointer-fine:h-10 pointer-fine:text-sm",
                "hover:bg-muted hover:text-foreground",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                // Current page: a deeper brand tint (20 %) with the label and icon in primary-strong
                // (primary one step deeper: about 5.8:1 on this tint, where plain primary would be
                // 4.4:1). aria-current marks it for screen readers.
                current && "bg-brand/20 font-semibold text-primary-strong hover:bg-brand/20 hover:text-primary-strong",
              )}
            >
              <Icon className="size-5 shrink-0" aria-hidden />
              <span className="truncate">{label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
