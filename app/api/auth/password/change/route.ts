import type { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend/server";
import { badOrigin, fail, fromBackendError, isSameOrigin, ok, readJson } from "@/lib/auth/bff";
import { COOKIE } from "@/lib/auth/config";
import { clearSessionCookies } from "@/lib/auth/cookies";

type Body = { currentPassword: string; password: string; confirm: string };

// Change password (screen A3 — forced on first sign-in with a temporary password).
// The backend signs out every session afterwards, so the user signs in again with the new password.
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return badOrigin();
  const token = req.cookies.get(COOKIE.access)?.value;
  if (!token) return fail(401, "UNAUTHENTICATED", "Your session has ended. Please sign in again.");
  const { currentPassword, password, confirm } = await readJson<Body>(req);
  if (typeof password !== "string" || password !== confirm) {
    return fail(400, "PASSWORD_MISMATCH", "The two new passwords don't match.");
  }
  const result = await backendFetch("auth/staff/change-password", {
    token,
    body: {
      ...(typeof currentPassword === "string" && currentPassword ? { currentPassword } : {}),
      newPassword: password,
      newPasswordConfirmation: confirm,
    },
    from: req,
  });
  if (!result.ok) return fromBackendError(result);
  const res = ok();
  clearSessionCookies(res);
  return res;
}
