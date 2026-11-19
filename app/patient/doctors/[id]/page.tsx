import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Building2, CalendarPlus, CircleAlert, Clock, Languages, MapPin, Phone, Star, Stethoscope, Video } from "lucide-react";
import { cn } from "cn";
import { PageHeader } from "@/components/page-parts";
import { initials } from "@/components/patient/doctor-card";
import { directionsUrl, type DoctorProfile } from "@/components/patient/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { formatClockTime, formatCount, formatDayKey, formatDayOfWeek, formatMoneyIn, formatRating } from "@/lib/format";

export const metadata: Metadata = { title: "Doctor - MediLink" };

// Doctor profile (PT-3, P6): credentials, about, services and fees, the clinic (address, hours,
// directions), reviews, and the next days with free times leading into booking.
// GET /patient/doctors/:id.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

const dayShort = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

function Panel({ id, title, icon: Icon, children }: { id: string; title: string; icon: typeof Star; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="min-w-0 space-y-3 rounded-2xl border bg-card p-4 sm:p-6">
      <h2 id={id} className="flex items-center gap-2 text-lg font-semibold tracking-[-0.01em]">
        <Icon className="size-5 text-brand" aria-hidden />
        {title}
      </h2>
      {children}
    </section>
  );
}

export default async function DoctorPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("patient");
  const { id } = await params;
  const result = /^[a-f0-9]{24}$/i.test(id) ? await apiGet<DoctorProfile>(`patient/doctors/${id}`) : null;
  const back = (
    <Link href="/patient/doctors" className="inline-flex h-12 items-center gap-1.5 rounded-lg text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring pointer-fine:h-9">
      <ArrowLeft className="size-4" aria-hidden />
      Find a doctor
    </Link>
  );
  if (!result?.ok) {
    return (
      <div className="space-y-6">
        {back}
        <PageHeader title="Doctor" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>This doctor isn&apos;t taking bookings right now</AlertTitle>
          <AlertDescription>Find another doctor at the same clinic or nearby.</AlertDescription>
        </Alert>
      </div>
    );
  }
  const d = result.body.data;
  const openDays = d.days.filter((x) => x.open > 0).slice(0, 6);
  const hours = [1, 2, 3, 4, 5, 6, 0].map((dow) => ({ dow, h: d.clinic.openingHours.find((o) => Number(o.dayOfWeek) === dow) }));

  return (
    <div className="space-y-6">
      {back}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <span aria-hidden className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-2xl font-semibold text-primary-strong">
          {initials(d.name)}
        </span>
        <div className="min-w-0 space-y-1">
          <h1 className="text-2xl leading-tight font-bold tracking-[-0.02em] sm:text-[1.75rem]">{d.name}</h1>
          {d.qualifications && <p className="text-muted-foreground">{d.qualifications}</p>}
          <p>
            {d.specializations.join(", ") || "General practice"}
            {d.experienceYears ? <span className="text-muted-foreground tabular"> · {d.experienceYears} years of experience</span> : null}
          </p>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Star className="size-4 text-brand" aria-hidden />
              {d.rating ? (
                <span className="tabular">
                  <span className="font-medium text-foreground">{formatRating(d.rating.average)}</span> ({formatCount(d.rating.count)} {d.rating.count === 1 ? "review" : "reviews"})
                </span>
              ) : (
                "No reviews yet"
              )}
            </span>
            {d.languages.length > 0 && (
              <span className="flex items-center gap-1.5">
                <Languages className="size-4 text-brand" aria-hidden />
                {d.languages.join(", ")}
              </span>
            )}
            {d.consultationTypes.includes("online") && (
              <span className="flex items-center gap-1.5">
                <Video className="size-4 text-brand" aria-hidden />
                Video visits
              </span>
            )}
          </p>
          {d.registrationNumber && <p className="text-xs text-muted-foreground">SLMC registration <span className="font-mono">{d.registrationNumber}</span></p>}
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          {d.biography && (
            <Panel id="about" title="About" icon={Stethoscope}>
              <p className="max-w-[65ch] whitespace-pre-line">{d.biography}</p>
            </Panel>
          )}

          <Panel id="services" title="Services and fees" icon={Clock}>
            {d.services.length ? (
              <ul className="divide-y">
                {d.services.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                    <span className="min-w-0">
                      <span className="block font-medium">{s.name}</span>
                      <span className="block text-sm text-muted-foreground tabular">
                        {s.durationMinutes} min
                        {s.consultationTypes.length === 1 && (s.consultationTypes[0] === "online" ? " · Video only" : " · In person only")}
                      </span>
                    </span>
                    <span className="font-semibold tabular">{s.price ? formatMoneyIn(s.price, "LKR") : "Free"}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Consultation. The clinic tells you the fee when you book.</p>
            )}
          </Panel>

          <Panel id="clinic" title={d.clinic.name} icon={Building2}>
            {d.clinic.address && <p className="break-words">{[d.clinic.address, d.clinic.city].filter(Boolean).join(", ")}</p>}
            <div className="flex flex-wrap gap-2">
              <a href={directionsUrl(d.clinic)} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline" })}>
                <MapPin aria-hidden />
                Directions
                <span className="sr-only"> (opens Google Maps)</span>
              </a>
              {d.clinic.phone && (
                <a href={`tel:${d.clinic.phone}`} className={buttonVariants({ variant: "outline" })}>
                  <Phone aria-hidden />
                  <span className="tabular">{d.clinic.phone}</span>
                </a>
              )}
            </div>
            {d.clinic.openingHours.length > 0 && (
              <dl className="grid max-w-sm grid-cols-[7rem_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
                {hours.map(({ dow, h }) => (
                  <div key={dow} className="contents">
                    <dt className="text-muted-foreground">{formatDayOfWeek(dow)}</dt>
                    <dd className="tabular">{!h || h.isClosed || !h.open || !h.close ? "Closed" : `${formatClockTime(h.open)} to ${formatClockTime(h.close)}`}</dd>
                  </div>
                ))}
              </dl>
            )}
          </Panel>

          <Panel id="reviews" title="Reviews" icon={Star}>
            {d.reviews.length ? (
              <ul className="divide-y">
                {d.reviews.map((r) => (
                  <li key={r.id} className="py-3 first:pt-0 last:pb-0">
                    <p className="flex items-center gap-2 text-sm">
                      <span className="font-semibold tabular">{r.rating} out of 5</span>
                      <span aria-hidden className="text-brand">
                        {"★".repeat(r.rating)}
                        <span className="text-muted-foreground">{"★".repeat(5 - r.rating)}</span>
                      </span>
                      <span className="text-muted-foreground">· {r.by}</span>
                    </p>
                    {r.comment && <p className="mt-1 max-w-[65ch] break-words">{r.comment}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No reviews yet. Patients can review after a visit.</p>
            )}
          </Panel>
        </div>

        <aside aria-labelledby="book-title" className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6 lg:sticky lg:top-20">
          <h2 id="book-title" className="text-lg font-semibold tracking-[-0.01em]">
            Book with {d.name}
          </h2>
          {openDays.length ? (
            <>
              <p className="text-sm text-muted-foreground">Days with free times, clinic time:</p>
              <ul className="grid grid-cols-2 gap-2">
                {openDays.map((x) => (
                  <li key={x.date}>
                    <Link
                      href={`/patient/book?doctor=${d.id}&date=${x.date}`}
                      className="flex min-h-14 flex-col justify-center rounded-lg border border-border-strong px-3 py-1.5 hover:border-brand hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      aria-label={`${formatDayKey(x.date)}, ${x.open} free ${x.open === 1 ? "time" : "times"}`}
                    >
                      <span className="text-sm font-medium tabular">{x.date === d.today ? "Today" : dayShort.format(new Date(`${x.date}T00:00:00Z`))}</span>
                      <span className="text-xs text-muted-foreground tabular">{formatCount(x.open)} free</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">No free times in the next few weeks. Try another doctor, or message the clinic.</p>
          )}
          <Link href={`/patient/book?doctor=${d.id}`} className={cn(buttonVariants({ size: "lg" }), "w-full")}>
            <CalendarPlus aria-hidden />
            Book an appointment
          </Link>
          <p className="text-xs text-muted-foreground">
            {d.policy.cancellationCutoffHours > 0 ? `You can cancel or move it online up to ${d.policy.cancellationCutoffHours} hours before.` : "You can cancel or move it online until it starts."}
          </p>
        </aside>
      </div>
    </div>
  );
}
