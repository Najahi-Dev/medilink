import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { COOKIE } from "@/lib/auth/config";
import { isSameOrigin, jsonError, parseJson } from "@/lib/auth/http";
import { verifyMfaToken } from "@/lib/auth/jwt";
import { RATE_LIMITS, clientIp, rateLimit, resetRateLimit, tooManyRequests } from "@/lib/auth/rate-limit";
import { ROLE_HOME, roleForPath, safeNextPath } from "@/lib/auth/roles";
import {
  clearAuthCookies,
  issueTokens,
  setAccessCookie,
  setRefreshCookie,
  toSessionUser,
} from "@/lib/auth/session";
import { checkMfaChallenge } from "@/lib/auth/session-store";
import { getDb } from "@/lib/mock/db";

// Step 2 of sign-in: the one-time code → access + refresh tokens.

const Body = z.object({
  code: z.string().regex(/^\d{6}$/),
  next: z.string().max(512).optional(),
});

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return jsonError(403, "bad_origin", "Request blocked.");

  const ip = clientIp(req);
  const limit = rateLimit(RATE_LIMITS.mfa, ip);
  if (!limit.ok) return tooManyRequests(limit);

  const body = await parseJson(req, Body);
  if (!body) return jsonError(400, "invalid_input", "Enter the 6-digit code we sent you.");

  const claims = await verifyMfaToken(req.cookies.get(COOKIE.mfa)?.value);
  if (!claims) return restart("Your code has expired. Please sign in again to get a new one.");

  const check = checkMfaChallenge(claims.jti, body.code);
  if (!check.ok) {
    if (check.reason !== "invalid") {
      return restart("Too many incorrect codes or the code expired. Please sign in again.");
    }
    return NextResponse.json(
      {
        error: "invalid_code",
        message: `That code isn't right. You have ${check.attemptsLeft} attempt${check.attemptsLeft === 1 ? "" : "s"} left.`,
        attemptsLeft: check.attemptsLeft,
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const db = await getDb();
  const stored = db.users.find((u) => u.id === check.userId && u.status === "active");
  if (!stored) return restart("This account is no longer active. Please contact your clinic.");

  const user = toSessionUser(stored);
  const { accessToken, refreshToken } = await issueTokens(user, ip);
  resetRateLimit(RATE_LIMITS.loginPerAccount, `${ip}:${stored.email}`);

  // Only honour ?next= when it points inside this user's own area.
  const next = safeNextPath(body.next);
  const redirectTo = user.mustChangePassword
    ? "/change-password"
    : next && roleForPath(new URL(next, req.nextUrl.origin).pathname) === user.role
      ? next
      : ROLE_HOME[user.role];

  const res = NextResponse.json({ user, redirectTo }, { headers: { "Cache-Control": "no-store" } });
  res.cookies.set(COOKIE.mfa, "", { path: "/api/auth", maxAge: 0 });
  setAccessCookie(res, accessToken);
  setRefreshCookie(res, refreshToken);
  return res;
}

function restart(message: string) {
  const res = NextResponse.json(
    { error: "mfa_restart", message },
    { status: 401, headers: { "Cache-Control": "no-store" } },
  );
  clearAuthCookies(res);
  return res;
}
