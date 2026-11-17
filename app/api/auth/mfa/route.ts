import type { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend/server";
import { badOrigin, fail, fromBackendError, isSameOrigin, readJson, signedIn } from "@/lib/auth/bff";
import { COOKIE } from "@/lib/auth/config";
import { readChallenge, type BackendTokens, type BackendUser } from "@/lib/auth/cookies";

// Super-admin sign-in, step 2 (screen S1): authenticator code or a backup code.
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return badOrigin();
  const challenge = readChallenge(req.cookies.get(COOKIE.challenge)?.value);
  if (challenge?.kind !== "mfa") {
    return fail(401, "MFA_RESTART", "Your sign-in timed out. Please enter your email and password again.");
  }
  const { code, next } = await readJson<{ code: string; next: string }>(req);
  const normalised = typeof code === "string" ? code.replace(/\s+/g, "") : "";
  if (!/^\d{6}$|^[a-f0-9]{10}$/i.test(normalised)) {
    return fail(400, "INVALID_INPUT", "Enter the 6-digit code from your authenticator app, or a backup code.");
  }

  const result = await backendFetch<BackendTokens & { user: BackendUser }>("auth/super-admin/mfa/login", {
    body: { challengeToken: challenge.token, code: normalised },
    from: req,
  });
  if (!result.ok) {
    // An expired or used challenge can't be retried: send the user back to the password step.
    if (result.status === 401 && /challenge/i.test(result.body.message)) {
      return fail(401, "MFA_RESTART", "Your sign-in timed out. Please enter your email and password again.");
    }
    return fromBackendError(result);
  }
  return signedIn(req, result.body.data, next);
}
