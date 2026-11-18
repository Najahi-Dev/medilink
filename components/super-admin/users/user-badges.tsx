import { Building2, ClipboardList, ShieldCheck, Stethoscope, UserRound, type LucideIcon } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { ROLE_NAME, type BackendRole } from "./types";

// Role pill (icon + name, so role is never colour-only) and the account status badge used in the
// users list and detail panel (S5).

const ROLE_ICON: Record<BackendRole, LucideIcon> = {
  super_admin: ShieldCheck,
  clinic_admin: Building2,
  doctor: Stethoscope,
  receptionist: ClipboardList,
  patient: UserRound,
};

export function RoleBadge({ role }: { role: BackendRole }) {
  const Icon = ROLE_ICON[role];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border-strong bg-surface-subtle px-2.5 py-0.5 text-xs font-semibold tracking-[0.02em] whitespace-nowrap text-foreground">
      <Icon className="size-3.5 text-brand" aria-hidden />
      {ROLE_NAME[role]}
    </span>
  );
}

export function UserStatus({ user }: { user: { isActive: boolean; mustChangePassword?: boolean; role: BackendRole } }) {
  if (!user.isActive) return <StatusBadge status="cancelled">Inactive</StatusBadge>;
  if (user.mustChangePassword && user.role !== "patient") return <StatusBadge status="pending">Awaiting first sign-in</StatusBadge>;
  return <StatusBadge status="confirmed">Active</StatusBadge>;
}
