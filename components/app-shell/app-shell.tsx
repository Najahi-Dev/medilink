import { Suspense } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { ROLE_HOME, ROLE_LABEL } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { getClinicName } from "@/lib/services/dashboard";
import type { Role } from "@/lib/types";
import { MobileNav } from "./mobile-nav";
import { NavLinks } from "./nav-links";
import { SignOutButton } from "./sign-out-button";
import { UserMenu } from "./user-menu";

// Signed-in layout for every role: sidebar on lg+, header + drawer below.
// The frame is static (prerendered); the user badge and page content stream in after the
// session check, so nothing role-specific renders before requireRole() passes.

export function AppShell({ role, children }: { role: Role; children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 bg-background">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r bg-card lg:flex">
        <Brand role={role} />
        <nav aria-label="Main" className="flex-1 overflow-y-auto p-3">
          <NavLinks role={role} />
        </nav>
        <div className="border-t p-3">
          <SignOutButton signInPath={role === "patient" ? "/patient-login" : "/login"} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b bg-card/95 pt-[env(safe-area-inset-top)] backdrop-blur supports-[backdrop-filter]:bg-card/80">
          <div className="flex h-16 items-center gap-2 px-4 sm:px-6 lg:px-8">
            <MobileNav role={role} />
            <Link
              href={ROLE_HOME[role]}
              aria-label="MediLink home"
              className="flex h-12 min-w-0 items-center rounded-lg focus-visible:outline-2 focus-visible:outline-ring lg:hidden"
            >
              <Logo title={null} className="h-6 sm:h-7" />
            </Link>
            <div className="ml-auto flex min-w-0 items-center gap-1">
              <Suspense fallback={<div className="h-12 w-48 animate-pulse rounded-lg bg-muted" />}>
                <TopBarActions role={role} />
              </Suspense>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-screen-2xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <Suspense fallback={<PageSkeleton />}>
            <RoleGate role={role}>{children}</RoleGate>
          </Suspense>
        </main>
      </div>
    </div>
  );
}

function Brand({ role }: { role: Role }) {
  return (
    <Link
      href={ROLE_HOME[role]}
      aria-label={`MediLink home (${ROLE_LABEL[role]})`}
      className="flex h-16 shrink-0 items-center gap-2 border-b px-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
    >
      <Logo title={null} className="h-5 min-w-0" />
      <span aria-hidden className="ml-auto shrink-0 rounded-full whitespace-nowrap bg-brand-soft px-2 py-0.5 font-sans text-xs font-semibold tracking-[0.02em] text-primary">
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
  const [clinic, unread] = await Promise.all([
    getClinicName(user.clinicId),
    apiGet<{ notifications: number }>("notifications/unread-count"),
  ]);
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
      <Link
        href={`${home}/notifications`}
        className="relative flex size-12 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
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
      </Link>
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

/** Skeleton for a signed-in page while its data loads (also used by each role's loading.tsx). */
export function PageSkeleton() {
  return (
    <div aria-hidden className="space-y-6">
      <div className="h-8 w-56 animate-pulse rounded-lg bg-muted" />
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-2xl bg-muted" />
    </div>
  );
}
