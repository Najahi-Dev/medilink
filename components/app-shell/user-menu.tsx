"use client";

import Link from "next/link";
import { Menu } from "@base-ui/react/menu";
import { ChevronDown, LogOut, UserRound } from "lucide-react";
import { cn } from "cn";
import { UserAvatar } from "@/components/account/user-avatar";
import { useSignOut } from "./sign-out-button";

// User menu in the top bar (A6): Profile and Sign out. Base UI Menu gives keyboard support,
// focus management and Escape to close.

const itemClass = cn(
  "flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-base text-foreground outline-none select-none pointer-fine:min-h-10 pointer-fine:text-sm",
  "data-highlighted:bg-muted",
);

export function UserMenu({
  name,
  subtitle,
  initials,
  avatarSrc = null,
  profileHref,
  signInPath,
}: {
  name: string;
  subtitle: string;
  initials: string;
  /** Profile photo URL (lib/avatar.ts), or null to show the initials. */
  avatarSrc?: string | null;
  profileHref: string;
  signInPath: string;
}) {
  const { signOut, pending } = useSignOut(signInPath);
  return (
    <Menu.Root>
      <Menu.Trigger
        className={cn(
          "flex h-12 min-w-0 items-center gap-3 rounded-lg px-2 text-left",
          "hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-popup-open:bg-muted",
        )}
        aria-label={`Account menu for ${name}`}
      >
        <span className="hidden min-w-0 text-right sm:block">
          <span className="block truncate text-sm font-semibold">{name}</span>
          <span className="block truncate text-xs text-muted-foreground">{subtitle}</span>
        </span>
        <UserAvatar src={avatarSrc} initials={initials} />
        <ChevronDown className="hidden size-4 shrink-0 text-muted-foreground sm:block" aria-hidden />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={8} className="z-50">
          <Menu.Popup
            className={cn(
              "min-w-56 rounded-xl border bg-popover p-1.5 text-popover-foreground shadow-lg outline-none",
              "origin-(--transform-origin) transition-[opacity,scale] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0",
            )}
          >
            <div className="px-3 pt-2 pb-2 sm:hidden">
              <p className="truncate text-sm font-semibold">{name}</p>
              <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
            </div>
            <Menu.LinkItem render={<Link href={profileHref} />} className={itemClass}>
              <UserRound className="size-5 text-brand" aria-hidden />
              Profile &amp; security
            </Menu.LinkItem>
            <Menu.Separator className="my-1 h-px bg-border" />
            <Menu.Item onClick={signOut} disabled={pending} className={cn(itemClass, "data-disabled:opacity-50")}>
              <LogOut className="size-5 text-muted-foreground" aria-hidden />
              {pending ? "Signing out…" : "Sign out"}
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
