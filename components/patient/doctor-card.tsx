import Link from "next/link";
import { Building2, Languages, Star, Video } from "lucide-react";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";
import { formatCount, formatMoneyIn, formatRating } from "@/lib/format";
import { dayKeyIn, formatDayIn, formatTimeIn } from "@/lib/format-zoned";
import type { DoctorHit } from "./types";

// Doctor card (UI rules §4.2): initials avatar, name and credentials, specialty and experience,
// trust signals (rating, languages, clinic), fee, and a quick-book strip with the next 3 times.

export const initials = (name: string) =>
  name
    .replace(/^Dr\.?\s+/i, "")
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

export function DoctorCard({ d }: { d: DoctorHit }) {
  const tz = d.clinic.timezone;
  return (
    <article aria-labelledby={`doc-${d.id}`} className="flex h-full flex-col rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex gap-4">
        <span aria-hidden className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-lg font-semibold text-primary-strong">
          {initials(d.name)}
        </span>
        <div className="min-w-0">
          <h3 id={`doc-${d.id}`} className="text-lg font-semibold tracking-[-0.01em]">
            <Link href={`/patient/doctors/${d.id}`} className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              {d.name}
            </Link>
          </h3>
          {d.qualifications && <p className="text-sm text-muted-foreground">{d.qualifications}</p>}
          <p className="text-sm">
            {d.specializations.join(", ") || "General practice"}
            {d.experienceYears ? <span className="text-muted-foreground tabular"> · {d.experienceYears} years</span> : null}
          </p>
        </div>
      </div>

      <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
        <li className="flex items-center gap-2">
          <Star className="size-4 shrink-0 text-brand" aria-hidden />
          {d.rating ? (
            <span className="tabular">
              <span className="font-medium text-foreground">{formatRating(d.rating.average)}</span> ({formatCount(d.rating.count)} {d.rating.count === 1 ? "review" : "reviews"})
            </span>
          ) : (
            "No reviews yet"
          )}
        </li>
        <li className="flex items-center gap-2">
          <Building2 className="size-4 shrink-0 text-brand" aria-hidden />
          <span className="min-w-0 truncate">
            {d.clinic.name}
            {d.clinic.city && `, ${d.clinic.city}`}
          </span>
        </li>
        {d.languages.length > 0 && (
          <li className="flex items-center gap-2">
            <Languages className="size-4 shrink-0 text-brand" aria-hidden />
            <span className="min-w-0 truncate">{d.languages.join(", ")}</span>
          </li>
        )}
        {d.consultationTypes.includes("online") && (
          <li className="flex items-center gap-2">
            <Video className="size-4 shrink-0 text-brand" aria-hidden />
            Video visits available
          </li>
        )}
      </ul>

      <div className="mt-4 flex-1 border-t pt-3">
        <p className="mb-2 flex items-baseline justify-between gap-2 text-sm">
          <span className="font-medium">Next free times</span>
          {d.feeFrom !== null && <span className="text-muted-foreground tabular">From {formatMoneyIn(d.feeFrom, "LKR")}</span>}
        </p>
        {d.nextSlots.length ? (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2">
            {d.nextSlots.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/patient/book?doctor=${d.id}&date=${dayKeyIn(s.startsAt, tz)}&slot=${s.id}`}
                  className="flex min-h-12 flex-col items-center justify-center rounded-lg border border-border-strong bg-card px-2 py-1 text-sm font-medium tabular hover:border-brand hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  aria-label={`Book ${formatDayIn(s.startsAt, tz)} at ${formatTimeIn(s.startsAt, tz)} with ${d.name}`}
                >
                  <span className="text-xs text-muted-foreground">{formatDayIn(s.startsAt, tz).split(",")[0]}</span>
                  {formatTimeIn(s.startsAt, tz)}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No free times soon.</p>
        )}
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <Link href={`/patient/doctors/${d.id}`} className={cn(buttonVariants({ variant: "outline" }), "w-full")}>
          View profile
        </Link>
        <Link href={`/patient/book?doctor=${d.id}`} className={cn(buttonVariants(), "w-full")}>
          Book
        </Link>
      </div>
    </article>
  );
}
