import { Suspense } from "react";
import { cn } from "cn";
import Link from "next/link";
import { Logo, LogoMark } from "@/components/brand/logo";
import { ROLE_HOME, ROLE_LABEL } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import type { Role } from "@/lib/types";
import { MobileNav } from "./mobile-nav";
import { NotificationBell } from "./notification-bell";
import { ThemeToggle } from "@/components/theme-toggle";
import { RouteLoading } from "./route-loading";
import { NavLinks } from "./nav-links";
import { BottomTabs } from "./bottom-tabs";
import { SidebarToggle } from "./sidebar-toggle";
import "./sidebar-rail.css";
import { SignOutButton } from "./sign-out-button";
import { UserMenu } from "./user-menu";

// Signed-in layout for every role: sidebar on lg+, header + drawer below.
// The frame is static (prerendered); the user badge and page content stream in after the
// session check, so nothing role-specific renders before requireRole() passes.

export function AppShell({ role, children }: { role: Role; children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 bg-background">
      <aside data-rail className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col overflow-x-hidden border-r bg-card lg:flex print:hidden">
        <Brand role={role} />
        <nav aria-label="Main" className="flex-1 overflow-y-auto overscroll-contain p-3 pb-10 scrollbar-none [mask-image:linear-gradient(to_bottom,black_calc(100%-2.5rem),transparent)]">
          <NavLinks role={role} />
        </nav>
        <div data-rail-stack className="flex items-center gap-1 border-t p-3">
          <SignOutButton className="min-w-0 flex-1" signInPath={role === "patient" ? "/patient-login" : "/login"} />
          <SidebarToggle />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b bg-card/95 pt-[env(safe-area-inset-top)] backdrop-blur supports-[backdrop-filter]:bg-card/80 print:hidden">
          <div className="flex h-16 items-center gap-2 px-4 sm:px-6 lg:px-8">
            <MobileNav role={role} />
            <Link
              href={ROLE_HOME[role]}
              aria-label="MediLink home"
              className="flex h-12 min-w-0 items-center rounded-lg focus-visible:outline-2 focus-visible:outline-ring lg:hidden"
            >
              {/* The full wordmark needs about 380 px next to the top-bar buttons; the symbol alone below that. */}
              <LogoMark className="h-6 w-auto min-[380px]:hidden" />
              <Logo title={null} className="hidden h-6 min-[380px]:block sm:h-7" />
            </Link>
            <div className="ml-auto flex min-w-0 items-center gap-1">
              <Suspense fallback={<div className="h-12 w-48 animate-pulse rounded-lg bg-muted" />}>
                <TopBarActions role={role} />
              </Suspense>
            </div>
          </div>
        </header>

        <main
          className={cn(
            "mx-auto w-full max-w-screen-2xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 print:max-w-none print:p-0",
            // Room for the bottom tab bar below lg.
            "pb-28 sm:pb-28 lg:pb-8",
          )}
        >
          <Suspense fallback={<PageSkeleton />}>
            <RoleGate role={role}>{children}</RoleGate>
          </Suspense>
        </main>
        <BottomTabs role={role} />
      </div>
    </div>
  );
}

function Brand({ role }: { role: Role }) {
  return (
    <Link
      href={ROLE_HOME[role]}
      aria-label={`MediLink home (${ROLE_LABEL[role]})`}
      data-rail-center
      className="flex h-16 shrink-0 items-center gap-2 border-b px-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
    >
      <span data-rail-hide className="min-w-0">
        <Logo title={null} className="h-5 min-w-0" />
      </span>
      <span data-rail-show>
        <LogoMark className="h-6 w-auto" />
      </span>
      <span data-rail-hide aria-hidden className="ml-auto shrink-0 rounded-full whitespace-nowrap bg-brand-soft px-2 py-0.5 font-sans text-xs font-semibold tracking-[0.02em] text-primary">
        {ROLE_LABEL[role]}
      </span>
    </Link>
  );
}

async function RoleGate({ role, children }: { role: Role; children: React.ReactNode }) {
  await requireRole(role);
  return children;
}

/** Top bar (A6): notification bell with unread count + user menu (Profile, Sign out). */
async function TopBarActions({ role }: { role: Role }) {
  const user = await requireRole(role);
  const unread = await apiGet<{ notifications: number }>("notifications/unread-count");
  const clinic = user.clinic?.name;
  const count = unread.ok ? unread.body.data.notifications : 0;
  const initials = user.name
    .replace(/^Dr\.?\s+/i, "")
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const home = ROLE_HOME[role];
  return (
    <>
      <ThemeToggle />
      <NotificationBell initialCount={count} home={home} />
      <UserMenu
        name={user.name}
        subtitle={clinic ?? ROLE_LABEL[role]}
        initials={initials}
        profileHref={`${home}/profile`}
        signInPath={role === "patient" ? "/patient-login" : "/login"}
      />
    </>
  );
}

/** Loading state for a signed-in page (each role's loading.tsx). */
export function PageSkeleton() {
  return <RouteLoading />;
}
