import "server-only";
import { getAccessToken } from "@/lib/auth/session";
import { backendFetch, type BackendResult } from "./server";

// Server Components: read from the backend as the signed-in user.
//   const result = await apiGet<Clinic[]>("clinics");
// Never throws for HTTP errors; check `result.ok`. proxy.ts refreshes expired tokens before pages
// render, so a 401 here means the session really ended.

export async function apiGet<T>(path: string): Promise<BackendResult<T>> {
  const token = (await getAccessToken()) ?? undefined;
  return backendFetch<T>(path, { token });
}

/** Backend list endpoints return { items, pagination }. */
export type Paginated<T> = {
  items: T[];
  pagination: { page: number; limit: number; total: number; pages: number };
};

/** Build a backend query string from page search params, keeping only the allowed keys. */
export function listQuery(params: Record<string, string | string[] | undefined>, allowed: string[]) {
  const query = new URLSearchParams();
  for (const key of allowed) {
    const value = params[key];
    if (typeof value === "string" && value.trim()) query.set(key, value.trim());
  }
  const text = query.toString();
  return text ? `?${text}` : "";
}
