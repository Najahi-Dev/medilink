import { Suspense } from "react";
import Link from "next/link";
import { HeartPulse } from "lucide-react";
import { ROLE_HOME, ROLE_LABEL } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/session";
import { getClinicName } from "@/lib/services/dashboard";
import type { Role } from "@/lib/types";
import { MobileNav } from "./mobile-nav";
import { NavLinks } from "./nav-links";
import { SignOutButton } from "./sign-out-button";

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
          <SignOutButton />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b bg-card/95 pt-[env(safe-area-inset-top)] backdrop-blur supports-[backdrop-filter]:bg-card/80">
          <div className="flex h-16 items-center gap-2 px-4 sm:px-6 lg:px-8">
            <MobileNav role={role} />
            <Link
              href={ROLE_HOME[role]}
              className="flex h-12 items-center gap-2 rounded-lg font-heading text-lg font-bold focus-visible:outline-2 focus-visible:outline-ring lg:hidden"
            >
              <HeartPulse className="size-6 text-primary" aria-hidden />
              MediLink
            </Link>
            <div className="ml-auto min-w-0">
              <Suspense fallback={<div className="h-10 w-40 animate-pulse rounded-lg bg-muted" />}>
                <UserBadge role={role} />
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
      className="flex h-16 shrink-0 items-center gap-2 border-b px-5 font-heading text-lg font-bold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
    >
      <HeartPulse className="size-6 text-primary" aria-hidden />
      MediLink
      <span className="ml-auto rounded-full bg-brand-soft px-2 py-0.5 font-sans text-xs font-semibold tracking-[0.02em] text-primary">
        {ROLE_LABEL[role]}
      </span>
    </Link>
  );
}

async function RoleGate({ role, children }: { role: Role; children: React.ReactNode }) {
  await requireRole(role);
  return children;
}

async function UserBadge({ role }: { role: Role }) {
  const user = await requireRole(role);
  const clinic = await getClinicName(user.clinicId);
  const initials = user.name
    .replace(/^Dr\.?\s+/i, "")
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("");
  return (
    <div className="flex min-w-0 items-center gap-3">
      <div className="hidden min-w-0 text-right sm:block">
        <p className="truncate text-sm font-semibold">{user.name}</p>
        <p className="truncate text-xs text-muted-foreground">{clinic ?? ROLE_LABEL[role]}</p>
      </div>
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-primary"
      >
        {initials}
      </span>
      <span className="sr-only">Signed in as {user.name}</span>
    </div>
  );
}

function PageSkeleton() {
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
