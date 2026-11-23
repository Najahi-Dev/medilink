import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { backendFetch } from "@/lib/backend/server";
import type { Role, SessionUser } from "@/lib/types";
import { COOKIE } from "./config";
import type { BackendUser } from "./cookies";
import { ROLE_HOME, fromBackendRole } from "./roles";

/** Map the API's user to the shape the UI uses. */
export function toSessionUser(user: BackendUser): SessionUser | null {
  const role = fromBackendRole(user.role);
  if (!role) return null;
  return {
    id: user.id,
    role,
    name: user.name,
    email: user.email ?? "",
    mustChangePassword: Boolean(user.mustChangePassword),
    clinicId: user.clinic?.id,
    clinic: user.clinic ?? null,
    avatarVersion: user.avatarVersion ?? null,
  };
}

/**
 * The signed-in user for Server Components and Route Handlers, or null. The backend checks the
 * token, the session (logout/revocation) and the account on every call; React `cache` makes this
 * one API call per request however many components ask.
 */
export const getSession = cache(async function getSession(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE.access)?.value;
  if (!token) return null;
  const result = await backendFetch<BackendUser>("auth/me", { token });
  if (!result.ok || !result.body.data) return null;
  return toSessionUser(result.body.data);
});

/** The backend access token for server-side API calls (null when signed out). */
export async function getAccessToken() {
  return (await cookies()).get(COOKIE.access)?.value ?? null;
}

/**
 * Require a signed-in user with one of `roles`. Signed-out users go to sign in; users of another
 * role go to their own area. proxy.ts is only the first line of defence; call this in every
 * protected page and layout.
 */
export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  const user = await getSession();
  if (!user) {
    // A token cookie the backend no longer accepts (signed out elsewhere, session revoked) still
    // looks valid to proxy.ts, which would bounce the sign-in page straight back here: an endless
    // reload. Go through refresh instead: it renews the session if it can, otherwise clears the
    // dead cookies and opens the right sign-in page.
    if (await getAccessToken()) redirect(`/api/auth/refresh?next=${encodeURIComponent(ROLE_HOME[roles[0] ?? "patient"])}`);
    redirect(roles.length === 1 && roles[0] === "patient" ? "/patient-login" : "/login");
  }
  if (roles.length && !roles.includes(user.role)) redirect(ROLE_HOME[user.role]);
  return user;
}
