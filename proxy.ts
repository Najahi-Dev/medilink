import { NextResponse, type NextRequest } from "next/server";
import { COOKIE } from "@/lib/auth/config";
import { verifyAccessToken } from "@/lib/auth/jwt";
import { ROLE_HOME, roleForPath } from "@/lib/auth/roles";

// First line of defence for role areas (Next 16 `proxy`, formerly `middleware`).
// It only checks the access token's signature, expiry and role — pages, layouts and
// Route Handlers still call requireRole()/getSession(), which also check revocation.
//
//  • no/expired access token → /api/auth/refresh?next=… (rotates the refresh token, comes back)
//  • wrong role              → that user's own area
//  • signed in on /login     → that user's own area

export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const claims = await verifyAccessToken(req.cookies.get(COOKIE.access)?.value);

  if (pathname === "/login") {
    return claims ? NextResponse.redirect(new URL(ROLE_HOME[claims.role], req.url)) : NextResponse.next();
  }

  const required = roleForPath(pathname);
  if (!required) return NextResponse.next();

  if (!claims) {
    const refresh = new URL("/api/auth/refresh", req.url);
    refresh.searchParams.set("next", pathname + search);
    return NextResponse.redirect(refresh);
  }

  if (claims.role !== required) {
    return NextResponse.redirect(new URL(ROLE_HOME[claims.role], req.url));
  }

  const res = NextResponse.next();
  // Signed-in pages hold health data: keep them out of shared/back-forward caches.
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}

export const config = {
  matcher: [
    "/login",
    "/patient/:path*",
    "/doctor/:path*",
    "/reception/:path*",
    "/admin/:path*",
    "/super-admin/:path*",
  ],
};
