import "server-only";

// Server-side client for the MediLink Express API (backend/). Used by Route Handlers and Server
// Components only — the browser talks to Next.js, never to the API directly.

const BASE_URL = (process.env.BACKEND_API_URL || "http://localhost:5000/api/v1").replace(/\/+$/, "");

/** The backend's response envelope. */
export type Envelope<T = unknown> = {
  success: boolean;
  message: string;
  code?: string;
  data: T;
};

export type BackendResult<T = unknown> = {
  ok: boolean;
  status: number;
  body: Envelope<T>;
};

export type BackendRequest = {
  method?: string;
  body?: unknown;
  /** Backend access token to send as a Bearer token. */
  token?: string;
  /** The incoming browser request, to forward its IP and user agent (rate limits, audit log). */
  from?: Request;
};

/**
 * The browser's IP as seen by Next.js. X-Forwarded-For is only trusted when Next.js runs behind a
 * proxy we control (TRUST_PROXY=1) or on Vercel; otherwise the header could be forged.
 */
export function clientIp(req: Request): string | undefined {
  const trusted = process.env.TRUST_PROXY === "1" || process.env.VERCEL === "1";
  if (!trusted) return undefined;
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip")?.trim() || undefined;
}

export function forwardHeaders(from?: Request, token?: string): Record<string, string> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;
  if (from) {
    const ip = clientIp(from);
    if (ip) headers["x-forwarded-for"] = ip;
    const agent = from.headers.get("user-agent");
    if (agent) headers["user-agent"] = agent;
  }
  return headers;
}

export const backendUrl = (path: string) => `${BASE_URL}/${path.replace(/^\/+/, "")}`;

const unreachable = <T,>(): BackendResult<T> => ({
  ok: false,
  status: 503,
  body: {
    success: false,
    message: "MediLink is temporarily unavailable. Please try again in a moment.",
    code: "BACKEND_UNAVAILABLE",
    data: null as T,
  },
});

/** Call the API and return its envelope. Never throws for HTTP or network errors. */
export async function backendFetch<T = unknown>(path: string, options: BackendRequest = {}): Promise<BackendResult<T>> {
  const headers = forwardHeaders(options.from, options.token);
  if (options.body !== undefined) headers["content-type"] = "application/json";
  let response: Response;
  try {
    response = await fetch(backendUrl(path), {
      method: options.method ?? (options.body === undefined ? "GET" : "POST"),
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: "no-store",
    });
  } catch {
    return unreachable<T>();
  }
  const body = (await response.json().catch(() => null)) as Envelope<T> | null;
  if (!body || typeof body.success !== "boolean") {
    return response.ok ? { ok: true, status: response.status, body: { success: true, message: "", data: body as T } } : unreachable<T>();
  }
  return { ok: response.ok, status: response.status, body };
}
