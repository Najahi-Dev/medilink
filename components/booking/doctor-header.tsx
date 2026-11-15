import { Languages, MapPin, Star } from "lucide-react";
import type { Doctor } from "@/lib/clinic-data";

export function DoctorHeader({ doctor }: { doctor: Doctor }) {
  const initials = doctor.name
    .replace(/^Dr\.\s*/, "")
    .split(" ")
    .map((part) => part[0])
    .join("");

  return (
    <div className="flex items-start gap-4 rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
      <div className="relative flex size-16 shrink-0 items-center justify-center rounded-xl bg-brand-soft font-heading text-xl font-bold text-primary">
        <span aria-hidden>{initials}</span>
        <span className="absolute -right-1 -bottom-1 size-4 rounded-full border-2 border-card bg-available" />
        <span className="sr-only">Available today</span>
      </div>
      <div className="min-w-0 space-y-1">
        <h2 className="text-lg leading-snug font-semibold tracking-[-0.01em]">
          {doctor.name}
          <span className="font-sans text-base font-normal text-muted-foreground">
            , {doctor.credentials}
          </span>
        </h2>
        <p className="text-sm text-muted-foreground">
          {doctor.specialty} • <span className="tabular">{doctor.yearsExperience}</span> yrs exp
        </p>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-sm text-muted-foreground">
          <li className="flex items-center gap-1.5">
            <Star className="size-4 fill-amber-400 text-amber-400" aria-hidden />
            <span className="tabular font-medium text-foreground">{doctor.rating.toFixed(1)}</span>
            <span className="tabular">({doctor.reviews} reviews)</span>
          </li>
          <li className="flex items-center gap-1.5">
            <Languages className="size-4" aria-hidden />
            {doctor.languages.join(", ")}
          </li>
          <li className="flex min-w-0 items-center gap-1.5">
            <MapPin className="size-4 shrink-0" aria-hidden />
            <span className="truncate">{doctor.clinic.name}</span>
          </li>
        </ul>
      </div>
    </div>
  );
}
