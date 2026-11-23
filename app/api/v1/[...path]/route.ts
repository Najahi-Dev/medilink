import { decodeJwt } from "jose";
import { NextResponse, type NextRequest } from "next/server";
import { backendUrl, forwardHeaders } from "@/lib/backend/server";
import { badOrigin, fail, isSameOrigin } from "@/lib/auth/bff";
import { ACCESS_TOKEN_SKEW_SEC, COOKIE } from "@/lib/auth/config";
import { clearSessionCookies, setSessionCookies, type BackendTokens, type BackendUser } from "@/lib/auth/cookies";
import { refreshWithBackend } from "@/lib/auth/refresh";

// Pass-through from the browser to the Express API: /api/v1/<path> → BACKEND_API_URL/<path>.
// Adds the user's access token from the httpOnly cookie, refreshes it when it has expired, and
// returns the backend response unchanged (JSON envelope or CSV).
//
// Sign-in endpoints are excluded: they return tokens, so they only go through /api/auth/*.

type Ctx = { params: Promise<{ path: string[] }> };

const BLOCKED_PREFIXES = ["auth/"];
// auth/ endpoints that never return tokens and are safe to reach through the pass-through.
const ALLOWED_AUTH_PATHS = [
  /^auth\/patients\/profile$/,
  /^auth\/profile$/,
  /^auth\/sessions$/,
  /^auth\/sessions\/[a-f0-9]{24}\/revoke$/,
  /^auth\/super-admin\/mfa\/backup-codes$/,
  /^auth\/avatar$/,
];
const PASSTHROUGH_RESPONSE_HEADERS = ["content-type", "content-disposition", "ratelimit", "ratelimit-policy", "retry-after"];

const expired = (token: string) => {
  try {
    const { exp } = decodeJwt(token);
    return !exp || exp - ACCESS_TOKEN_SKEW_SEC <= Date.now() / 1000;
  } catch {
    return true;
  }
};

async function handle(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  const target = path.map(encodeURIComponent).join("/");
  if (!ALLOWED_AUTH_PATHS.some((allowed) => allowed.test(target)) && BLOCKED_PREFIXES.some((prefix) => `${target}/`.startsWith(prefix))) {
    return fail(404, "NOT_FOUND", "Not found.");
  }
  if (req.method !== "GET" && req.method !== "HEAD" && !isSameOrigin(req)) return badOrigin();

  let token = req.cookies.get(COOKIE.access)?.value;
  const state: { renewed: (BackendTokens & { user: BackendUser }) | null } = { renewed: null };
  const refreshToken = req.cookies.get(COOKIE.refresh)?.value;

  const renew = async () => {
    if (!refreshToken) return false;
    const result = await refreshWithBackend(refreshToken, req);
    if (!result.ok) return false;
    state.renewed = result.body.data;
    token = result.body.data.accessToken;
    return true;
  };

  if ((!token || expired(token)) && refreshToken) await renew();

  const body = req.method === "GET" || req.method === "HEAD" ? undefined : await req.arrayBuffer();
  const send = () => {
    const headers = forwardHeaders(req, token);
    const contentType = req.headers.get("content-type");
    if (contentType) headers["content-type"] = contentType;
    return fetch(`${backendUrl(target)}${req.nextUrl.search}`, {
      method: req.method,
      headers,
      body: body && body.byteLength ? body : undefined,
      cache: "no-store",
    });
  };

  let upstream: Response;
  try {
    upstream = await send();
    // Token expired between our check and the backend's: refresh once and retry.
    if (upstream.status === 401 && !state.renewed && refreshToken && (await renew())) upstream = await send();
  } catch {
    return fail(503, "BACKEND_UNAVAILABLE", "MediLink is temporarily unavailable. Please try again in a moment.");
  }

  // The profile photo URL carries ?v=<version>, so this browser may keep it; everything else is no-store.
  const cacheable = target === "auth/avatar" && req.method === "GET" && upstream.ok;
  const headers = new Headers({ "Cache-Control": cacheable ? "private, max-age=86400" : "no-store" });
  for (const name of PASSTHROUGH_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  const res = new NextResponse(upstream.body, { status: upstream.status, headers });
  if (state.renewed) setSessionCookies(res, state.renewed, state.renewed.user);
  else if (upstream.status === 401 && refreshToken) clearSessionCookies(res);
  return res;
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
