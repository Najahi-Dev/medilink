// Table state (search, filters, sort, page) lives in the URL so views can be shared and survive
// a refresh. Never put personal data in these params (UI rules §9) — only filter values and ids.

export type SearchParams = Record<string, string | string[] | undefined>;

export const param = (params: SearchParams, key: string) => {
  const value = params[key];
  return typeof value === "string" ? value : undefined;
};

/** `pathname?…` with `updates` applied to the current params (null / "" removes a key). */
export function hrefWith(pathname: string, current: SearchParams, updates: Record<string, string | number | null | undefined>) {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(current)) {
    if (typeof value === "string" && value) next.set(key, value);
  }
  for (const [key, value] of Object.entries(updates)) {
    if (value === null || value === undefined || value === "") next.delete(key);
    else next.set(key, String(value));
  }
  const query = next.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export type SortState = { by: string; order: "asc" | "desc" };

export function sortFrom(params: SearchParams, fallback: SortState): SortState {
  const by = param(params, "sortBy") ?? fallback.by;
  const order = param(params, "sortOrder") === "asc" ? "asc" : param(params, "sortOrder") === "desc" ? "desc" : fallback.order;
  return { by, order };
}
