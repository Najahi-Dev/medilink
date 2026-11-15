import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextResponse } from "next/server";
import { getDb } from "@/lib/mock/db";
import type { Role, SessionUser } from "@/lib/types";
import {
  ACCESS_TOKEN_TTL_SEC,
  COOKIE,
  MFA_CHALLENGE_TTL_SEC,
  REFRESH_COOKIE_PATH,
  REFRESH_TOKEN_TTL_SEC,
  isProd,
} from "./config";
import { signAccessToken, signRefreshToken, verifyAccessToken } from "./jwt";
import { ROLE_HOME } from "./roles";
import { createSession, isSessionActive } from "./session-store";

// Tokens live only in httpOnly cookies: JavaScript (and therefore XSS) can never read them.
// SameSite=Lax blocks cross-site POSTs; the auth POST endpoints also check Origin.

const base = { httpOnly: true, secure: isProd, sameSite: "lax" as const };

export function setAccessCookie(res: NextResponse, token: string) {
  res.cookies.set(COOKIE.access, token, { ...base, path: "/", maxAge: ACCESS_TOKEN_TTL_SEC });
}

export function setRefreshCookie(res: NextResponse, token: string) {
  res.cookies.set(COOKIE.refresh, token, {
    ...base,
    path: REFRESH_COOKIE_PATH,
    maxAge: REFRESH_TOKEN_TTL_SEC,
  });
}

export function setMfaCookie(res: NextResponse, token: string) {
  res.cookies.set(COOKIE.mfa, token, { ...base, path: "/api/auth", maxAge: MFA_CHALLENGE_TTL_SEC });
}

export function clearAuthCookies(res: NextResponse) {
  res.cookies.set(COOKIE.access, "", { ...base, path: "/", maxAge: 0 });
  res.cookies.set(COOKIE.refresh, "", { ...base, path: REFRESH_COOKIE_PATH, maxAge: 0 });
  res.cookies.set(COOKIE.mfa, "", { ...base, path: "/api/auth", maxAge: 0 });
}

export function toSessionUser(u: SessionUser): SessionUser {
  return {
    id: u.id,
    role: u.role,
    name: u.name,
    email: u.email,
    clinicId: u.clinicId,
    mustChangePassword: u.mustChangePassword,
  };
}

/** Start a new signed-in session: a fresh refresh-token family plus both tokens. */
export async function issueTokens(user: SessionUser, ip: string) {
  const { sid, jti } = createSession(user.id, ip);
  return signTokensFor(user, sid, jti);
}

export async function signTokensFor(user: SessionUser, sid: string, jti: string) {
  const [accessToken, refreshToken] = await Promise.all([
    signAccessToken({
      sub: user.id,
      role: user.role,
      clinicId: user.clinicId,
      sid,
      mcp: user.mustChangePassword,
    }),
    signRefreshToken({ sub: user.id, sid, jti }),
  ]);
  return { accessToken, refreshToken };
}

/**
 * The signed-in user for Server Components and Route Handlers, or null.
 * Unlike proxy.ts (signature check only), this also checks the session wasn't revoked
 * and the account is still active. Deduplicated per request with React `cache`.
 */
export const getSession = cache(async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  const claims = await verifyAccessToken(store.get(COOKIE.access)?.value);
  if (!claims || !isSessionActive(claims.sid)) return null;
  const db = await getDb();
  const user = db.users.find((u) => u.id === claims.sub);
  if (!user || user.status !== "active") return null;
  return toSessionUser(user);
});

/**
 * Require a signed-in user with one of `roles`. Signed-out users go to login; users of
 * another role go to their own area. Call this in every protected page/layout and Route
 * Handler — proxy.ts is only the first line of defence.
 */
export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  const user = await getSession();
  if (!user) redirect("/login");
  if (roles.length && !roles.includes(user.role)) redirect(ROLE_HOME[user.role]);
  return user;
}

export const homeFor = (role: Role) => ROLE_HOME[role];
