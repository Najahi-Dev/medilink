// Role → area mapping. Safe to import from proxy, server and client code (no secrets, no Node APIs).
import type { Role } from "@/lib/types";

export const ROLE_HOME: Record<Role, string> = {
  patient: "/patient",
  doctor: "/doctor",
  reception: "/reception",
  clinic_admin: "/admin",
  super_admin: "/super-admin",
};

export const ROLE_LABEL: Record<Role, string> = {
  patient: "Patient",
  doctor: "Doctor",
  reception: "Reception",
  clinic_admin: "Clinic admin",
  super_admin: "Super admin",
};

/** Which role may open a protected path, or null when the path is not role-protected. */
export function roleForPath(pathname: string): Role | null {
  for (const [role, home] of Object.entries(ROLE_HOME) as [Role, string][]) {
    if (pathname === home || pathname.startsWith(`${home}/`)) return role;
  }
  return null;
}

/**
 * Only allow same-site relative paths as post-login redirects, so `?next=` can't send
 * users to another origin (open redirect).
 */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  return next;
}
