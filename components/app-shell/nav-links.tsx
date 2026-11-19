"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";
import type { Role } from "@/lib/types";
import { NAV, activeItem, type NavItem } from "./nav-config";

/** Consecutive items with the same group become one section under a small heading. */
function sectionsOf(items: NavItem[]) {
  const sections: { group: string | undefined; items: NavItem[] }[] = [];
  for (const item of items) {
    const last = sections.at(-1);
    if (last && last.group === item.group) last.items.push(item);
    else sections.push({ group: item.group, items: [item] });
  }
  return sections;
}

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
    <div className="space-y-5">
      {sectionsOf(NAV[role]).map((section, index) => {
        const headingId = section.group ? `nav-${role}-${index}` : undefined;
        return (
          <div key={section.group ?? `top-${index}`} role={section.group ? "group" : undefined} aria-labelledby={headingId}>
            {section.group && (
              <>
                <p id={headingId} data-rail-sr className="px-3 pb-1.5 text-xs font-semibold tracking-[0.02em] text-muted-foreground uppercase">
                  {section.group}
                </p>
                <span data-rail-show aria-hidden className="mx-3 mb-2 h-px bg-border" />
              </>
            )}
            <NavItems items={section.items} activeHref={activeHref} onNavigate={onNavigate} />
          </div>
        );
      })}
    </div>
  );
}

function NavItems({ items, activeHref, onNavigate }: { items: NavItem[]; activeHref: string | undefined; onNavigate?: () => void }) {
  return (
    <ul className="space-y-1">
      {items.map(({ href, label, icon: Icon }) => {
        const current = activeHref === href;
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={current ? "page" : undefined}
              title={label}
              data-rail-center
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
              <span data-rail-sr className="truncate">{label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
