"use client";

// Browser fetch wrapper for our own Next.js routes:
//  • /api/auth/*  — sign-in flows (never retried; a 401 there is an answer, not an expired session)
//  • /api/v1/*    — pass-through to the Express API (returns the backend's { success, message, data })
// Tokens are httpOnly cookies, so the browser sends them automatically. The /api/v1 pass-through
// already refreshes expired access tokens; a 401 that still comes back means the session is over.

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public data?: Record<string, unknown>,
  ) {
    super(message);
  }
}

const isAuthRoute = (path: string) => path.startsWith("/api/auth/");
 
export async function apiFetch<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(path, {
      credentials: "same-origin",
      ...rest,
      headers: { ...(json !== undefined && { "Content-Type": "application/json" }), ...headers },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "We couldn't reach MediLink. Check your connection and try again.");
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !isAuthRoute(path)) {
      // Session is gone: a hard navigation drops all client state of the old session.
      const signIn = window.location.pathname.startsWith("/patient") ? "/patient-login" : "/login";
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign(`${signIn}?next=${encodeURIComponent(window.location.pathname)}`);
    }
    throw new ApiError(
      res.status,
      data.code ?? data.error ?? "UNKNOWN",
      data.message ?? "Something went wrong. Please try again.",
      data,
    );
  }
  return data as T;
}
