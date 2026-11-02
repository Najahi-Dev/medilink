import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { isProd } from "@/lib/auth/config";
import { isSameOrigin, jsonError, parseJson } from "@/lib/auth/http";
import { signMfaToken } from "@/lib/auth/jwt";
import { fakeVerify, verifyPassword } from "@/lib/auth/password";
import { RATE_LIMITS, clientIp, rateLimit, rateLimitHeaders, tooManyRequests } from "@/lib/auth/rate-limit";
import { setMfaCookie } from "@/lib/auth/session";
import { createMfaChallenge } from "@/lib/auth/session-store";
import { getDb } from "@/lib/mock/db";

// Step 1 of sign-in: email + password → MFA challenge (never tokens directly).

const Body = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(200),
});

const INVALID = "That email and password don't match. Check them and try again.";

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return jsonError(403, "bad_origin", "Request blocked.");

  const ip = clientIp(req);
  const ipLimit = rateLimit(RATE_LIMITS.login, ip);
  if (!ipLimit.ok) return tooManyRequests(ipLimit);

  const body = await parseJson(req, Body);
  if (!body) return jsonError(400, "invalid_input", "Enter your email and password.");

  const accountLimit = rateLimit(RATE_LIMITS.loginPerAccount, `${ip}:${body.email}`);
  if (!accountLimit.ok) return tooManyRequests(accountLimit);

  const db = await getDb();
  const user = db.users.find((u) => u.email === body.email);
  const valid = user ? await verifyPassword(body.password, user.passwordHash) : await fakeVerify(body.password);
  if (!user || !valid) return jsonError(401, "invalid_credentials", INVALID, rateLimitHeaders(ipLimit));

  if (user.status === "deactivated") {
    return jsonError(403, "deactivated", "This account is no longer active. Please contact your clinic.");
  }
  if (user.status === "pending_verification") {
    return jsonError(403, "unverified", "Please verify your email first — check your inbox for the link.");
  }

  const challenge = createMfaChallenge(user.id);
  const mfaToken = await signMfaToken({ sub: user.id, jti: challenge.id });
  // TODO(backend): deliver challenge.code by email, or by SMS through SMSlenz.

  const res = NextResponse.json(
    {
      mfa: { method: user.mfaMethod, destination: maskEmail(user.email) },
      // Mock mode only: show the code on screen so the flow can be tested without email/SMS.
      ...(isProd ? {} : { devCode: challenge.code }),
    },
    { headers: { "Cache-Control": "no-store", ...rateLimitHeaders(ipLimit) } },
  );
  setMfaCookie(res, mfaToken);
  return res;
}

function maskEmail(email: string) {
  const [name, domain] = email.split("@");
  return `${name.slice(0, 2)}${"•".repeat(Math.max(1, name.length - 2))}@${domain}`;
}
