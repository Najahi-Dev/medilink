// Cookie names and settings shared by proxy.ts, Route Handlers and Server Components.
// Keep this free of Node-only APIs (proxy.ts imports it).
//
// The browser never sees backend tokens: they live in httpOnly cookies on the Next.js origin,
// and Next.js forwards them to the Express API server-side.

export const COOKIE = {
  /** Backend access token (15 min). */
  access: "ml_at",
  /** Backend refresh token. Sent only to /api routes (refresh, logout, API pass-through). */
  refresh: "ml_rt",
  /** Super-admin MFA challenge or setup token between the password and code steps. */
  challenge: "ml_ch",
  /** Set while the account must change its temporary password; proxy.ts gates every page on it. */
  mustChangePassword: "ml_mcp",
} as const;

export const REFRESH_COOKIE_PATH = "/api";
export const CHALLENGE_COOKIE_PATH = "/api/auth";

/** Refresh slightly early so a token never expires between proxy.ts and the backend call. */
export const ACCESS_TOKEN_SKEW_SEC = 30;

export const isProd = process.env.NODE_ENV === "production";
