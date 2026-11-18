import "server-only";
import { backendFetch } from "@/lib/backend/server";
import type { BackendTokens, BackendUser } from "./cookies";

/** Exchange the refresh token for a new pair. The backend rotates it and detects reuse. */
export function refreshWithBackend(refreshToken: string, from: Request) {
  return backendFetch<BackendTokens & { user: BackendUser }>("auth/refresh", {
    method: "POST",
    body: { refreshToken },
    from,
  });
}
