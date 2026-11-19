"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { cn } from "cn";
import { SearchableSelect } from "@/components/forms/searchable-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/ui/loader";

// Find a doctor filters (PT-2): search, then clinic / specialty / language (long lists, searchable
// selects), visit type and "available" and sort (short lists, chips). Every change updates the URL,
// so results can be shared and the back button works. On phones the extra filters fold away.

type Option = { value: string; label: string };

function Chips({ legend, name, options, value, onChange }: { legend: string; name: string; options: Option[]; value: string; onChange: (v: string) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "inline-flex h-12 cursor-pointer items-center rounded-full border px-4 text-sm font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring pointer-fine:h-10",
              value === o.value ? "border-2 border-primary bg-brand-soft text-primary-strong" : "border-border-strong bg-card hover:bg-accent",
            )}
          >
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="sr-only" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function DoctorFilters({ clinics, specializations, languages }: { clinics: Option[]; specializations: Option[]; languages: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [search, setSearch] = useState(params.get("search") ?? "");
  const firstRender = useRef(true);

  const update = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    next.delete("page");
    const q = next.toString();
    startTransition(() => router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false }));
  };

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const timer = setTimeout(() => update({ search: search.trim() || null }), 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only re-run when the text changes
  }, [search]);

  const extra = ["clinicId", "specializationId", "language", "type", "when"].filter((k) => params.get(k)).length;
  const any = extra > 0 || Boolean(params.get("search")) || Boolean(params.get("sort"));

  return (
    <div className="space-y-3">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1 space-y-1.5">
          <Label htmlFor="doctor-search">Search</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input id="doctor-search" type="search" value={search} onChange={(e) => setSearch(e.currentTarget.value)} placeholder="Doctor, specialty, service or clinic" className="pl-11" autoComplete="off" />
          </div>
        </div>
        <span aria-live="polite" className="flex size-12 shrink-0 items-center justify-center">
          {pending && <Loader size="sm" label="Updating results" />}
        </span>
      </div>

      <details className="group rounded-2xl border bg-card lg:open:bg-card" open={extra > 0 || undefined}>
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-2xl px-4 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
          <SlidersHorizontal className="size-5 text-brand" aria-hidden />
          Filters and sort
          {extra > 0 && <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground tabular">{extra}</span>}
          <span className="ml-auto text-sm text-muted-foreground group-open:hidden">Show</span>
          <span className="ml-auto hidden text-sm text-muted-foreground group-open:inline">Hide</span>
        </summary>
        <div className="space-y-4 border-t p-4">
          <div className="grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(13rem,1fr))]">
            <SearchableSelect id="f-clinic" label="Clinic" options={clinics} value={params.get("clinicId") ?? ""} onChange={(v) => update({ clinicId: v || null })} allLabel="Any clinic" searchPlaceholder="Search clinics…" emptyText="No clinic matches" />
            <SearchableSelect id="f-spec" label="Specialty" options={specializations} value={params.get("specializationId") ?? ""} onChange={(v) => update({ specializationId: v || null })} allLabel="Any specialty" searchPlaceholder="Search specialties…" emptyText="No specialty matches" />
            {languages.length > 0 && (
              <SearchableSelect id="f-lang" label="Speaks" options={languages.map((l) => ({ value: l, label: l }))} value={params.get("language") ?? ""} onChange={(v) => update({ language: v || null })} allLabel="Any language" searchPlaceholder="Search languages…" emptyText="No language matches" />
            )}
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <Chips legend="Visit" name="f-type" value={params.get("type") ?? ""} onChange={(v) => update({ type: v || null })} options={[{ value: "", label: "Any" }, { value: "in_person", label: "In person" }, { value: "online", label: "Video" }]} />
            <Chips legend="Free" name="f-when" value={params.get("when") ?? ""} onChange={(v) => update({ when: v || null })} options={[{ value: "", label: "Any time" }, { value: "today", label: "Today" }, { value: "week", label: "This week" }]} />
            <Chips legend="Sort by" name="f-sort" value={params.get("sort") ?? ""} onChange={(v) => update({ sort: v || null })} options={[{ value: "", label: "Soonest" }, { value: "rating", label: "Rating" }, { value: "fee", label: "Fee" }]} />
          </div>
          {any && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setSearch("");
                update({ search: null, clinicId: null, specializationId: null, language: null, type: null, when: null, sort: null });
              }}
            >
              <X aria-hidden />
              Clear filters
            </Button>
          )}
        </div>
      </details>
    </div>
  );
}
