// Token lifetimes and cookie names. Imported by proxy.ts, so keep this free of Node-only APIs.

export const ACCESS_TOKEN_TTL_SEC = 15 * 60; // 15 minutes
export const REFRESH_TOKEN_TTL_SEC = 7 * 24 * 60 * 60; // 7 days
export const MFA_CHALLENGE_TTL_SEC = 5 * 60; // 5 minutes
export const MFA_MAX_ATTEMPTS = 5;

export const COOKIE = {
  access: "ml_at",
  refresh: "ml_rt",
  mfa: "ml_mfa",
} as const;

/** The refresh cookie is only sent to the auth endpoints, never to pages or other APIs. */
export const REFRESH_COOKIE_PATH = "/api/auth";

export const JWT_ISSUER = "medilink";
export const JWT_AUDIENCE = "medilink-web";

export const isProd = process.env.NODE_ENV === "production";
