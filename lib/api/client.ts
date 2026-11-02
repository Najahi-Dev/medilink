"use client";

// Browser fetch wrapper for our own API. Tokens are httpOnly cookies, so the browser sends
// them automatically; this only handles the 401 → refresh → retry dance.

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

let refreshing: Promise<boolean> | null = null;

/** One refresh at a time: parallel 401s wait for the same rotation instead of racing it. */
function refreshSession() {
  refreshing ??= fetch("/api/auth/refresh", { method: "POST", credentials: "same-origin" })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

const NO_RETRY = ["/api/auth/login", "/api/auth/mfa", "/api/auth/refresh", "/api/auth/logout"];

export async function apiFetch<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  const request = () =>
    fetch(path, {
      credentials: "same-origin",
      ...rest,
      headers: { ...(json !== undefined && { "Content-Type": "application/json" }), ...headers },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });

  let res = await request();
  if (res.status === 401 && !NO_RETRY.includes(path) && (await refreshSession())) {
    res = await request();
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !NO_RETRY.includes(path)) {
      // Session is gone: a hard navigation drops all client state of the old session.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`);
    }
    throw new ApiError(
      res.status,
      data.error ?? "unknown",
      data.message ?? "Something went wrong. Please try again.",
      data,
    );
  }
  return data as T;
}
