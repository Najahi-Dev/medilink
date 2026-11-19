"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";
import { SearchableSelect } from "@/components/forms/searchable-select";

// Search box + filter selects above a DataTable. Every change updates the URL (and resets to
// page 1), so the server page re-fetches and the view can be shared or refreshed.

export type ToolbarFilter = {
  name: string;
  label: string;
  options: { value: string; label: string }[];
  /** Label of the "no filter" option. */
  allLabel?: string;
};


export function TableToolbar({
  searchLabel = "Search",
  searchPlaceholder,
  filters = [],
  children,
}: {
  searchLabel?: string;
  searchPlaceholder?: string;
  filters?: ToolbarFilter[];
  /** Extra actions on the right (e.g. Export, Add). */
  children?: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [search, setSearch] = useState(params.get("search") ?? "");
  const firstRender = useRef(true);

  const update = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    next.delete("page");
    const query = next.toString();
    startTransition(() => router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false }));
  };

  // Debounced search: wait until the user pauses typing.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const timer = setTimeout(() => update({ search: search.trim() || null }), 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only re-run when the text changes
  }, [search]);

  const active = filters.some((filter) => params.get(filter.name)) || Boolean(params.get("search"));

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
      <div className="grid flex-1 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]">
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="table-search">{searchLabel}</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              id="table-search"
              type="search"
              value={search}
              placeholder={searchPlaceholder}
              onChange={(e) => setSearch(e.currentTarget.value)}
              className="pl-11"
              autoComplete="off"
            />
          </div>
        </div>
        {filters.map((filter) => (
          <SearchableSelect
            key={filter.name}
            id={`filter-${filter.name}`}
            label={filter.label}
            options={filter.options}
            value={params.get(filter.name) ?? ""}
            onChange={(value) => update({ [filter.name]: value || null })}
            allLabel={filter.allLabel ?? "All"}
            searchPlaceholder={`Search ${filter.label.toLowerCase()}…`}
            emptyText={`No ${filter.label.toLowerCase()} matches`}
          />
        ))}
      </div>
      <div className={cn("flex flex-wrap items-center gap-2", !children && !active && "hidden lg:flex")}>
        <span aria-live="polite" className="flex size-12 items-center justify-center">
          {pending && <Loader size="sm" label="Updating results" />}
        </span>
        {active && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setSearch("");
              update(Object.fromEntries([["search", null], ...filters.map((filter) => [filter.name, null])]));
            }}
          >
            <X aria-hidden />
            Clear filters
          </Button>
        )}
        {children}
      </div>
    </div>
  );
}
