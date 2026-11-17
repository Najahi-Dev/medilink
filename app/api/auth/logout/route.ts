import type { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend/server";
import { badOrigin, isSameOrigin, ok } from "@/lib/auth/bff";
import { COOKIE } from "@/lib/auth/config";
import { clearSessionCookies } from "@/lib/auth/cookies";
import { refreshWithBackend } from "@/lib/auth/refresh";

// Sign out: revoke the session on the backend (so a stolen refresh token stops working) and clear
// the cookies. Always clears cookies, even if the backend can't be reached.
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return badOrigin();
  let token = req.cookies.get(COOKIE.access)?.value;
  const refreshToken = req.cookies.get(COOKIE.refresh)?.value;
  if (!token && refreshToken) {
    // Access token already expired: refresh once so the backend can revoke the session.
    const refreshed = await refreshWithBackend(refreshToken, req);
    if (refreshed.ok) token = refreshed.body.data.accessToken;
  }
  if (token) await backendFetch("auth/logout", { method: "POST", token, from: req });
  const res = ok();
  clearSessionCookies(res);
  return res;
}
