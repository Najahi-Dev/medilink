import { NextResponse, type NextRequest } from "next/server";
import { COOKIE } from "@/lib/auth/config";
import { isSameOrigin, jsonError } from "@/lib/auth/http";
import { verifyRefreshToken } from "@/lib/auth/jwt";
import { RATE_LIMITS, clientIp, rateLimit, tooManyRequests } from "@/lib/auth/rate-limit";
import { safeNextPath } from "@/lib/auth/roles";
import {
  clearAuthCookies,
  setAccessCookie,
  setRefreshCookie,
  signTokensFor,
  toSessionUser,
} from "@/lib/auth/session";
import { revokeSession, rotateSession } from "@/lib/auth/session-store";
import { getDb } from "@/lib/mock/db";

// Refresh-token rotation. Every use returns a new refresh token; replaying an old one
// revokes the whole session (see rotateSession).
//
//  POST → used by lib/api/client.ts when an API call returns 401. JSON response.
//  GET  → used by proxy.ts when a page request has no valid access token. Redirects back
//         to ?next= on success, or to /login on failure.

type Outcome = { ok: true; tokens: { accessToken: string; refreshToken: string } } | { ok: false };

async function refresh(req: NextRequest): Promise<Outcome> {
  const claims = await verifyRefreshToken(req.cookies.get(COOKIE.refresh)?.value);
  if (!claims) return { ok: false };

  const rotated = rotateSession(claims.sid, claims.jti);
  if (!rotated.ok) return { ok: false };

  const db = await getDb();
  const user = db.users.find((u) => u.id === rotated.userId);
  if (!user || user.status !== "active") {
    revokeSession(claims.sid);
    return { ok: false };
  }
  return { ok: true, tokens: await signTokensFor(toSessionUser(user), claims.sid, rotated.jti) };
}

function withTokens(res: NextResponse, outcome: Outcome) {
  if (outcome.ok) {
    setAccessCookie(res, outcome.tokens.accessToken);
    setRefreshCookie(res, outcome.tokens.refreshToken);
  } else {
    clearAuthCookies(res);
  }
  res.headers.set("Cache-Control", "no-store");
  return res;
}

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return jsonError(403, "bad_origin", "Request blocked.");
  const limit = rateLimit(RATE_LIMITS.refresh, clientIp(req));
  if (!limit.ok) return tooManyRequests(limit);

  const outcome = await refresh(req);
  const res = outcome.ok
    ? NextResponse.json({ ok: true })
    : NextResponse.json(
        { error: "session_expired", message: "Your session has ended. Please sign in again." },
        { status: 401 },
      );
  return withTokens(res, outcome);
}

export async function GET(req: NextRequest) {
  const next = safeNextPath(req.nextUrl.searchParams.get("next")) ?? "/";
  const limit = rateLimit(RATE_LIMITS.refresh, clientIp(req));
  const outcome: Outcome = limit.ok ? await refresh(req) : { ok: false };

  const target = new URL(outcome.ok ? next : "/login", req.nextUrl.origin);
  if (!outcome.ok && next !== "/") target.searchParams.set("next", next);
  return withTokens(NextResponse.redirect(target, 303), outcome);
}
