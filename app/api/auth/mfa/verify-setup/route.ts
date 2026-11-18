import type { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend/server";
import { badOrigin, fail, fromBackendError, isSameOrigin, readJson, signedIn } from "@/lib/auth/bff";
import { COOKIE } from "@/lib/auth/config";
import { readChallenge, type BackendTokens, type BackendUser } from "@/lib/auth/cookies";

// Super-admin first sign-in: confirm the first authenticator code, turn MFA on and sign in.
// Returns the one-time backup codes so the screen can show them once.
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return badOrigin();
  const challenge = readChallenge(req.cookies.get(COOKIE.challenge)?.value);
  if (challenge?.kind !== "setup") {
    return fail(401, "MFA_RESTART", "Your sign-in timed out. Please enter your email and password again.");
  }
  const { code, next } = await readJson<{ code: string; next: string }>(req);
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) {
    return fail(400, "INVALID_INPUT", "Enter the 6-digit code from your authenticator app.");
  }
  const result = await backendFetch<BackendTokens & { user: BackendUser; backupCodes: string[] }>(
    "auth/super-admin/mfa/verify-setup",
    { body: { setupToken: challenge.token, code }, from: req },
  );
  if (!result.ok) return fromBackendError(result);
  const { backupCodes, ...session } = result.body.data;
  return signedIn(req, session, next, { backupCodes });
}
