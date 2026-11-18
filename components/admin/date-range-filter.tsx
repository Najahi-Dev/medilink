"use client";

import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { cn } from "cn";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";

// From / To date inputs that live in the URL (like TableToolbar), resetting to page 1 on change.
// `from` and `to` are the effective dates the server used, so the inputs show defaults too.

export function DateRangeFilter({ from, to, idPrefix = "range", presets = [] }: { from: string; to: string; idPrefix?: string; presets?: { label: string; from: string; to: string }[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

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

  return (
    <div className={cn("flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end", pending && "opacity-80")} aria-busy={pending || undefined}>
      <div className="grid grid-cols-2 gap-3 sm:w-[24rem]">
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor={`${idPrefix}-from`}>From</Label>
          <Input key={`f-${from}`} id={`${idPrefix}-from`} type="date" className="tabular" defaultValue={from} max={to} onChange={(e) => e.currentTarget.value && update({ from: e.currentTarget.value })} />
        </div>
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor={`${idPrefix}-to`}>To</Label>
          <Input key={`t-${to}`} id={`${idPrefix}-to`} type="date" className="tabular" defaultValue={to} min={from} onChange={(e) => e.currentTarget.value && update({ to: e.currentTarget.value })} />
        </div>
      </div>
      {presets.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Quick ranges">
          {presets.map((p) => {
            const on = p.from === from && p.to === to;
            return (
              <button
                key={p.label}
                type="button"
                aria-pressed={on}
                onClick={() => update({ from: p.from, to: p.to })}
                className={cn(
                  "inline-flex h-12 items-center rounded-full border px-4 text-sm font-medium outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-fine:h-10",
                  on ? "border-2 border-primary bg-brand-soft text-primary" : "border-border-strong bg-card hover:bg-accent",
                )}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      )}
      <span aria-live="polite" className="flex size-12 items-center justify-center">
        {pending && <Loader size="sm" label="Updating" />}
      </span>
    </div>
  );
}
