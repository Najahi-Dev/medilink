import { decodeJwt } from "jose";
import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_TOKEN_SKEW_SEC, COOKIE } from "@/lib/auth/config";
import { ROLE_HOME, fromBackendRole, roleForPath } from "@/lib/auth/roles";

// First line of defence for page routing (Next 16 `proxy`, formerly `middleware`).
//
// It only *reads* the backend access token (role + expiry) to route; it does not verify the
// signature. Every page still calls requireRole(), which asks the backend (/auth/me) — that is the
// real check, and all data comes from the backend with the same token.
//
//  • no / expiring access token on a role page → /api/auth/refresh?next=… (rotates, comes back)
//  • temporary password                       → /change-password until it is changed
//  • wrong role                               → that user's own area
//  • signed in on a sign-in page              → that user's own area

const SIGN_IN_PAGES = ["/login", "/patient-login", "/forgot-password", "/register", "/recover-id"];

function readAccess(req: NextRequest) {
  const token = req.cookies.get(COOKIE.access)?.value;
  if (!token) return null;
  try {
    const claims = decodeJwt(token);
    const role = fromBackendRole(typeof claims.role === "string" ? claims.role : undefined);
    const fresh = typeof claims.exp === "number" && claims.exp - ACCESS_TOKEN_SKEW_SEC > Date.now() / 1000;
    return role && fresh ? { role } : null;
  } catch {
    return null;
  }
}

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const session = readAccess(req);
  const mustChange = req.cookies.get(COOKIE.mustChangePassword)?.value === "1";

  if (pathname === "/change-password") {
    if (session) return NextResponse.next(); // forced (temporary password) or voluntary change
    const refresh = new URL("/api/auth/refresh", req.url);
    refresh.searchParams.set("next", "/change-password");
    return NextResponse.redirect(refresh);
  }

  if (SIGN_IN_PAGES.includes(pathname)) {
    if (!session) return NextResponse.next();
    return NextResponse.redirect(new URL(mustChange ? "/change-password" : ROLE_HOME[session.role], req.url));
  }

  const required = roleForPath(pathname);
  if (!required) return NextResponse.next();

  if (!session) {
    const refresh = new URL("/api/auth/refresh", req.url);
    refresh.searchParams.set("next", pathname + search);
    return NextResponse.redirect(refresh);
  }
  if (mustChange) return NextResponse.redirect(new URL("/change-password", req.url));
  if (session.role !== required) return NextResponse.redirect(new URL(ROLE_HOME[session.role], req.url));

  const res = NextResponse.next();
  // Signed-in pages hold health data: keep them out of shared and back/forward caches.
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}

export const config = {
  matcher: [
    "/login",
    "/patient-login",
    "/forgot-password",
    "/register",
    "/recover-id",
    "/change-password",
    "/patient/:path*",
    "/doctor/:path*",
    "/reception/:path*",
    "/admin/:path*",
    "/super-admin/:path*",
  ],
};
