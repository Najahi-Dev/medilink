import type { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend/server";
import { badOrigin, fail, fromBackendError, isSameOrigin, ok } from "@/lib/auth/bff";
import { COOKIE } from "@/lib/auth/config";
import { clearSessionCookies } from "@/lib/auth/cookies";

// "Sign out of all devices" (S9): revokes every session of this account, including this one.
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return badOrigin();
  const token = req.cookies.get(COOKIE.access)?.value;
  if (!token) return fail(401, "UNAUTHENTICATED", "Your session has ended. Please sign in again.");
  const result = await backendFetch("auth/logout-all", { method: "POST", token, from: req });
  if (!result.ok && result.status !== 401) return fromBackendError(result);
  const res = ok();
  clearSessionCookies(res);
  return res;
}
