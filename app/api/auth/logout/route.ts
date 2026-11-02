import { NextResponse, type NextRequest } from "next/server";
import { COOKIE } from "@/lib/auth/config";
import { isSameOrigin, jsonError } from "@/lib/auth/http";
import { verifyAccessToken, verifyRefreshToken } from "@/lib/auth/jwt";
import { clearAuthCookies } from "@/lib/auth/session";
import { revokeSession } from "@/lib/auth/session-store";

// Revokes the session server-side (so a stolen refresh token stops working) and clears cookies.
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return jsonError(403, "bad_origin", "Request blocked.");

  const [refresh, access] = await Promise.all([
    verifyRefreshToken(req.cookies.get(COOKIE.refresh)?.value),
    verifyAccessToken(req.cookies.get(COOKIE.access)?.value),
  ]);
  const sid = refresh?.sid ?? access?.sid;
  if (sid) revokeSession(sid);

  const res = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  clearAuthCookies(res);
  return res;
}
