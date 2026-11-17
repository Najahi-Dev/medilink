import type { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend/server";
import { badOrigin, fail, fromBackendError, isSameOrigin, ok, readJson } from "@/lib/auth/bff";

type Body = { email: string; code: string; password: string; confirm: string };

// Staff forgot password, step 2: code from the email + new password. Signs out every device.
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return badOrigin();
  const { email, code, password, confirm } = await readJson<Body>(req);
  if (typeof email !== "string" || typeof code !== "string" || !/^\d{6}$/.test(code)) {
    return fail(400, "INVALID_INPUT", "Enter the 6-digit code from the email.");
  }
  if (typeof password !== "string" || password !== confirm) {
    return fail(400, "PASSWORD_MISMATCH", "The two passwords don't match.");
  }
  const result = await backendFetch("auth/staff/reset-password", {
    body: { email: email.trim(), otp: code, newPassword: password, newPasswordConfirmation: confirm },
    from: req,
  });
  if (!result.ok) return fromBackendError(result);
  return ok();
}
