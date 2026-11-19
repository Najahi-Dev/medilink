import type { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend/server";
import { badOrigin, fail, fromBackendError, isSameOrigin, ok, readJson, signedIn } from "@/lib/auth/bff";
import { setChallengeCookie, type BackendTokens, type BackendUser } from "@/lib/auth/cookies";

type Body = { email: string; password: string; rememberMe: boolean; next: string };
type LoginData = Partial<BackendTokens> & {
  user?: BackendUser;
  requiresMfa?: boolean;
  challengeToken?: string;
  requiresMfaSetup?: boolean;
  setupToken?: string;
};

// Staff and super-admin sign-in (screen A1). Super admins continue to an authenticator-code step;
// the challenge token is kept in an httpOnly cookie, never handed to the browser.
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return badOrigin();
  const { email, password, rememberMe, next } = await readJson<Body>(req);
  if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
    return fail(400, "INVALID_INPUT", "Enter your email and password.");
  }

  const result = await backendFetch<LoginData>("auth/staff/login", {
    body: { email: email.trim(), password, rememberMe: rememberMe === true },
    from: req,
  });
  if (!result.ok) return fromBackendError(result);
  const data = result.body.data;

  if (data.requiresMfaSetup && data.setupToken) {
    const res = ok({ step: "mfa_setup" });
    setChallengeCookie(res, "setup", data.setupToken);
    return res;
  }
  if (data.requiresMfa && data.challengeToken) {
    const res = ok({ step: "mfa" });
    setChallengeCookie(res, "mfa", data.challengeToken);
    return res;
  }
  if (data.accessToken && data.refreshToken && data.user) {
    return signedIn(req, { ...(data as BackendTokens), user: data.user }, next, { step: "done" });
  }
  return fail(502, "UNEXPECTED_RESPONSE", "Something went wrong. Please try again.");
}
