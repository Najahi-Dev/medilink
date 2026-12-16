import { NextResponse, type NextRequest } from "next/server";
import { badOrigin, fail, isSameOrigin, ok, requestOrigin } from "@/lib/auth/bff";
import { COOKIE } from "@/lib/auth/config";
import { clearSessionCookies, setSessionCookies } from "@/lib/auth/cookies";
import { refreshWithBackend } from "@/lib/auth/refresh";
import { loginPathFor, safeNextPath } from "@/lib/auth/roles";

// Refresh-token rotation via the backend.
//  POST → used by lib/api/client.ts when an API call returns 401 (JSON answer).
//  GET  → used by proxy.ts when a page request has no valid access token: redirects back to
//         ?next= on success, or to the right sign-in page on failure.

async function refresh(req: NextRequest) {
  const refreshToken = req.cookies.get(COOKIE.refresh)?.value;
  if (!refreshToken) return null;
  const result = await refreshWithBackend(refreshToken, req);
  return result.ok ? result.body.data : null;
}

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return badOrigin();
  const session = await refresh(req);
  if (!session) {
    const res = fail(401, "SESSION_EXPIRED", "Your session has ended. Please sign in again.");
    clearSessionCookies(res);
    return res;
  }
  const res = ok();
  setSessionCookies(res, session, session.user);
  return res;
}

export async function GET(req: NextRequest) {
  const origin = requestOrigin(req);
  const next = safeNextPath(req.nextUrl.searchParams.get("next")) ?? "/";
  const session = await refresh(req);
  if (session) {
    const res = NextResponse.redirect(new URL(next, origin), 303);
    setSessionCookies(res, session, session.user);
    res.headers.set("Cache-Control", "no-store");
    return res;
  }
  const login = new URL(loginPathFor(new URL(next, origin).pathname), origin);
  if (next !== "/") login.searchParams.set("next", next);
  const res = NextResponse.redirect(login, 303);
  clearSessionCookies(res);
  res.headers.set("Cache-Control", "no-store");
  return res;
}
