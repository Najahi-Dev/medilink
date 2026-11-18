import type { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend/server";
import { badOrigin, fail, fromBackendError, isSameOrigin, ok } from "@/lib/auth/bff";
import { COOKIE } from "@/lib/auth/config";
import { readChallenge } from "@/lib/auth/cookies";

// Super-admin first sign-in: create the authenticator secret and return its QR code (screen S1 setup).
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return badOrigin();
  const challenge = readChallenge(req.cookies.get(COOKIE.challenge)?.value);
  if (challenge?.kind !== "setup") {
    return fail(401, "MFA_RESTART", "Your sign-in timed out. Please enter your email and password again.");
  }
  const result = await backendFetch<{ qrCode: string; manualEntryKey: string }>("auth/super-admin/mfa/setup", {
    body: { setupToken: challenge.token },
    from: req,
  });
  if (!result.ok) return fromBackendError(result);
  return ok({ qrCode: result.body.data.qrCode, manualEntryKey: result.body.data.manualEntryKey });
}
