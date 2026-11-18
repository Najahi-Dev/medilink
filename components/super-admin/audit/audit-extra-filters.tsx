"use client";

import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Clock, TriangleAlert } from "lucide-react";
import { cn } from "cn";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// Date range and the two "only show…" switches for the audit log (S7). Like TableToolbar, every
// change goes into the URL so the server page re-fetches and the view can be shared.

export function AuditExtraFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  const update = (key: string, value: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    const query = next.toString();
    startTransition(() => router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false }));
  };

  const toggles = [
    { key: "flagged", label: "Flagged only", icon: TriangleAlert },
    { key: "offHours", label: "Out of hours only", icon: Clock },
  ];

  return (
    <div className={cn("flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end", pending && "opacity-70")} aria-busy={pending || undefined}>
      <div className="grid grid-cols-2 gap-3 sm:w-[24rem]">
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="audit-from">From</Label>
          <Input id="audit-from" type="date" className="tabular" defaultValue={params.get("startDate") ?? ""} max={params.get("endDate") ?? undefined} onChange={(e) => update("startDate", e.currentTarget.value || null)} />
        </div>
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="audit-to">To</Label>
          <Input id="audit-to" type="date" className="tabular" defaultValue={params.get("endDate") ?? ""} min={params.get("startDate") ?? undefined} onChange={(e) => update("endDate", e.currentTarget.value || null)} />
        </div>
      </div>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">Show only</legend>
        {toggles.map(({ key, label, icon: Icon }) => {
          const on = params.get(key) === "true";
          return (
            <label
              key={key}
              className={cn(
                "inline-flex h-12 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium select-none has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring pointer-fine:h-10",
                on ? "border-2 border-status-pend-border bg-status-pend-bg text-status-pend-fg" : "border-border-strong bg-card text-foreground hover:bg-accent",
              )}
            >
              <input type="checkbox" className="sr-only" checked={on} onChange={(e) => update(key, e.currentTarget.checked ? "true" : null)} />
              <Icon className="size-4" aria-hidden />
              {label}
            </label>
          );
        })}
      </fieldset>
    </div>
  );
}
