// Profile photos. The photo is served (to its owner only) by GET /api/v1/auth/avatar; the version
// from /auth/me goes in the URL so a new photo is a new URL and the browser may cache each one.

/** Image URL for a photo version, or null when there's no photo. */
export const avatarUrl = (version: string | null | undefined) => (version ? `/api/v1/auth/avatar?v=${encodeURIComponent(version)}` : null);

/** Up to two initials, ignoring a "Dr" title. */
export const initialsOf = (name: string) =>
  name
    .replace(/^Dr\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
