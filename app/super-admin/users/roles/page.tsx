import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CircleAlert, Info } from "lucide-react";
import { PageHeader } from "@/components/page-parts";
import { PermissionsGrid, type PermissionRow } from "@/components/super-admin/users/permissions-grid";
import { RoleBadge } from "@/components/super-admin/users/user-badges";
import { UsersTabs } from "@/components/super-admin/users/users-tabs";
import { ROLE_ORDER, type BackendRole } from "@/components/super-admin/users/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";

export const metadata: Metadata = { title: "Roles & permissions - MediLink" };

// Roles and their permissions (S5). The grid comes from GET /roles/permissions
// (backend/config/permissions.js + what super admins have switched off) and is editable.

const ROLE_SUMMARY: Record<BackendRole, string> = {
  super_admin: "Runs MediLink: clinics, clinic admins, every account, audit logs and system reports.",
  clinic_admin: "Runs one clinic: its doctors, reception staff, services, schedules and reports.",
  doctor: "Sees their own schedule and patients, and writes consultation notes.",
  receptionist: "Registers patients, books and checks in visits, and takes payments at one clinic.",
  patient: "Books, moves and cancels their own visits, pays online and reads their records.",
};

// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function RolesPage() {
  await requireRole("super_admin");
  const result = await apiGet<{ permissions: PermissionRow[] }>("roles/permissions");

  return (
    <div className="space-y-6">
      <PageHeader title="Users & roles" description="Every account in MediLink: patients, clinic staff and super admins." />
      <UsersTabs current="/super-admin/users/roles" />

      <section aria-labelledby="roles-title" className="space-y-4">
        <h2 id="roles-title" className="text-[1.375rem] font-semibold tracking-[-0.015em]">
          The five roles
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {ROLE_ORDER.map((role) => (
            <li key={role} className="flex flex-col items-start rounded-xl border bg-card p-4">
              <RoleBadge role={role} />
              <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">{ROLE_SUMMARY[role]}</p>
              <Link
                href={`/super-admin/users?role=${role}`}
                className="mt-3 inline-flex h-12 items-center gap-1.5 self-start rounded-lg text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring pointer-fine:h-10"
              >
                View accounts
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="perm-title" className="space-y-4">
        {result.ok ? (
          <PermissionsGrid initial={result.body.data.permissions} />
        ) : (
          <>
            <h2 id="perm-title" className="text-[1.375rem] font-semibold tracking-[-0.015em]">
              What each role can do
            </h2>
            <Alert variant="error" role="alert">
              <CircleAlert aria-hidden />
              <AlertTitle>We couldn&apos;t load the permissions</AlertTitle>
              <AlertDescription>{result.body.message || "Please refresh the page in a moment."}</AlertDescription>
            </Alert>
          </>
        )}

        <Alert variant="info">
          <Info aria-hidden />
          <AlertTitle>&quot;Own only&quot; means their own clinic or their own records</AlertTitle>
          <AlertDescription>
            Clinic admins, doctors and reception staff only ever see the clinic they belong to. Patients only see their own appointments, payments and records.
            Switching a permission off takes effect within 30 seconds.
          </AlertDescription>
        </Alert>
      </section>
    </div>
  );
}
