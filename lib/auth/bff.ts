import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { BackendResult } from "@/lib/backend/server";
import { setSessionCookies, type BackendTokens, type BackendUser } from "./cookies";
import { ROLE_HOME, fromBackendRole, roleForPath, safeNextPath } from "./roles";

// Helpers for the /api/auth/* Route Handlers that sit between the browser and the Express API
// ("backend for frontend"). Responses to the browser use { error, message, ... } on failure —
// the shape lib/api/client.ts expects — and never include backend tokens.

const noStore = { "Cache-Control": "no-store" };

/** Resolve the origin the browser actually requested (respects Host / forwarded headers). */
export function requestOrigin(req: NextRequest): string {
  const host = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || req.headers.get("host")?.trim();
  if (host) {
    const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || req.nextUrl.protocol.replace(/:$/, "");
    return `${proto}://${host}`;
  }
  return req.nextUrl.origin;
}

/** CSRF defence in depth for state-changing endpoints (cookies are already SameSite=Lax). */
export function isSameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") === "same-origin";
  return origin === requestOrigin(req) || origin === req.nextUrl.origin;
}

export async function readJson<T = Record<string, unknown>>(req: NextRequest): Promise<Partial<T>> {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? body : {};
  } catch {
    return {};
  }
}

export function fail(status: number, error: string, message: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ error, message, ...extra }, { status, headers: noStore });
}

export const badOrigin = () => fail(403, "bad_origin", "Request blocked.");

// Plain-language versions of backend messages people see on the sign-in screens (UI rules §8).
const FRIENDLY: Record<string, string> = {
  "Invalid credentials": "That email and password don't match. Check them and try again.",
  "Account temporarily locked": "Too many unsuccessful attempts, so this account is locked for a while. Please try again later.",
  "Account is inactive": "This account is no longer active. Please contact your clinic.",
  "This account has been deactivated":
    "This account has been deactivated, so you can't sign in. Ask your clinic administrator or MediLink support to reactivate it.",
  "Invalid or expired verification code": "That code isn't right or has expired. Check it, or send a new code.",
  "Invalid MFA code": "That code isn't right. Use the latest code from your authenticator app.",
  "Current password is incorrect": "Your current password isn't right. Check it and try again.",
  "Please wait before requesting another code": "We sent you a code a moment ago. Please wait a few minutes before asking for another.",
};

/** Pass a backend error through in the browser's shape (keeps field errors and conflict data). */
export function fromBackendError(result: BackendResult) {
  const { code, message, data } = result.body;
  const fallback = result.status === 429 ? "RATE_LIMITED" : result.status === 401 ? "UNAUTHENTICATED" : "REQUEST_FAILED";
  const text =
    FRIENDLY[message] ??
    (result.status === 422 ? "Some details aren't valid. Check the form and try again." : message) ??
    "Something went wrong. Please try again.";
  return fail(result.status, code ?? fallback, text || "Something went wrong. Please try again.", data ? { data } : undefined);
}

export function ok(body: Record<string, unknown> = { ok: true }) {
  return NextResponse.json(body, { headers: noStore });
}

/**
 * Finish a successful sign-in: store the tokens in cookies and tell the browser where to go.
 * Users with a temporary password go to /change-password first; otherwise `next` is honoured only
 * when it points inside the user's own area.
 */
export function signedIn(
  req: NextRequest,
  data: BackendTokens & { user: BackendUser },
  next: unknown,
  extra: Record<string, unknown> = {},
) {
  const role = fromBackendRole(data.user.role);
  if (!role) return fail(403, "UNSUPPORTED_ROLE", "This account can't sign in here.");
  const wanted = safeNextPath(typeof next === "string" ? next : null);
  const redirectTo = data.user.mustChangePassword
    ? "/change-password"
    : wanted && (roleForPath(new URL(wanted, req.nextUrl.origin).pathname) === role || wanted.startsWith("/scan/"))
      ? wanted
      : ROLE_HOME[role];
  const res = ok({ redirectTo, user: { name: data.user.name, role }, ...extra });
  setSessionCookies(res, data, data.user);
  return res;
}
