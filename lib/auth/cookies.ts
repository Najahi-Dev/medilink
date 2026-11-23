import "server-only";
import { decodeJwt } from "jose";
import type { NextResponse } from "next/server";
import { CHALLENGE_COOKIE_PATH, COOKIE, REFRESH_COOKIE_PATH, isProd } from "./config";

// Writes the backend's tokens into httpOnly cookies. JavaScript (and so XSS) can never read them;
// SameSite=Lax blocks cross-site POSTs, and the auth Route Handlers also check Origin.

export type BackendTokens = {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt?: string;
  refreshTokenExpiresAt?: string;
};

export type BackendUser = {
  id: string;
  name: string;
  email?: string;
  role: string;
  patientId?: string;
  mustChangePassword?: boolean;
  isProfileComplete?: boolean;
  /** Clinic staff only: the clinic they work at now. */
  clinic?: { id: string; name: string; code: string; isActive: boolean } | null;
  avatarVersion?: string | null;
};

const base = { httpOnly: true, secure: isProd, sameSite: "lax" as const };

const secondsUntil = (iso: string | undefined, token: string) => {
  const exp = iso ? Date.parse(iso) / 1000 : decodeJwt(token).exp ?? 0;
  return Math.max(0, Math.floor(exp - Date.now() / 1000));
};

export function setSessionCookies(res: NextResponse, tokens: BackendTokens, user?: BackendUser) {
  const refreshMaxAge = secondsUntil(tokens.refreshTokenExpiresAt, tokens.refreshToken);
  res.cookies.set(COOKIE.access, tokens.accessToken, {
    ...base,
    path: "/",
    maxAge: secondsUntil(tokens.accessTokenExpiresAt, tokens.accessToken),
  });
  res.cookies.set(COOKIE.refresh, tokens.refreshToken, { ...base, path: REFRESH_COOKIE_PATH, maxAge: refreshMaxAge });
  if (user?.mustChangePassword) {
    res.cookies.set(COOKIE.mustChangePassword, "1", { ...base, path: "/", maxAge: refreshMaxAge });
  } else if (user) {
    res.cookies.set(COOKIE.mustChangePassword, "", { ...base, path: "/", maxAge: 0 });
  }
  res.cookies.set(COOKIE.challenge, "", { ...base, path: CHALLENGE_COOKIE_PATH, maxAge: 0 });
}

export function clearSessionCookies(res: NextResponse) {
  res.cookies.set(COOKIE.access, "", { ...base, path: "/", maxAge: 0 });
  res.cookies.set(COOKIE.refresh, "", { ...base, path: REFRESH_COOKIE_PATH, maxAge: 0 });
  res.cookies.set(COOKIE.mustChangePassword, "", { ...base, path: "/", maxAge: 0 });
  res.cookies.set(COOKIE.challenge, "", { ...base, path: CHALLENGE_COOKIE_PATH, maxAge: 0 });
}

/** Super-admin MFA: keep the challenge/setup token server-side between the password and code steps. */
export type ChallengeKind = "mfa" | "setup";

export function setChallengeCookie(res: NextResponse, kind: ChallengeKind, token: string) {
  res.cookies.set(COOKIE.challenge, `${kind}.${token}`, { ...base, path: CHALLENGE_COOKIE_PATH, maxAge: 5 * 60 });
}

export function readChallenge(value: string | undefined): { kind: ChallengeKind; token: string } | null {
  if (!value) return null;
  const dot = value.indexOf(".");
  const kind = value.slice(0, dot);
  if (kind !== "mfa" && kind !== "setup") return null;
  return { kind, token: value.slice(dot + 1) };
}
