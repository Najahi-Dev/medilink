import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  Building2,
  CalendarCheck,
  CalendarPlus,
  ClipboardCheck,
  Clock,
  HeartPulse,
  IdCard,
  KeyRound,
  MessageSquareText,
  Phone,
  RefreshCw,
  UserRound,
  Video,
} from "lucide-react";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";
import { SiteHeader } from "@/components/site-header";
import { BookingPreview } from "@/components/landing/booking-preview";
import { doctor } from "@/lib/clinic-data";

// Public landing page. Server Component: no client JS beyond the shared header. Entrance motion is
// CSS (tw-animate), which globals.css switches off under prefers-reduced-motion.

const WRAP = "mx-auto w-full max-w-screen-2xl px-4 sm:px-6 lg:px-8";
const H2 = "text-[1.75rem] leading-tight font-bold tracking-[-0.02em] sm:text-[2.25rem]";
const LEAD = "mt-3 max-w-[60ch] text-[1.0625rem] leading-relaxed text-muted-foreground";

const STEPS = [
  {
    icon: Clock,
    title: "Choose a time",
    text: "See every open slot for the next two weeks, grouped into morning, afternoon and evening. Pick in the clinic or by video.",
  },
  {
    icon: UserRound,
    title: "Add your details",
    text: "Name, date of birth and phone number. Booking for your child or a parent? Choose who the visit is for.",
  },
  {
    icon: ClipboardCheck,
    title: "Review and confirm",
    text: "Check the doctor, time and visit type on one screen, then confirm. You get a booking reference straight away.",
  },
];

const AFTER = [
  {
    icon: BellRing,
    title: "Reminders by SMS or WhatsApp",
    text: "Turn on a reminder when you book and get a message the day before your visit.",
  },
  {
    icon: CalendarPlus,
    title: "Add it to your calendar",
    text: "One tap for Google Calendar, or a file for Apple Calendar and Outlook.",
  },
  {
    icon: RefreshCw,
    title: "Reschedule or cancel online",
    text: "Plans change. Move or cancel your visit from your account, no phone call needed.",
  },
  {
    icon: KeyRound,
    title: "No password to remember",
    text: "Sign in with your patient ID and a one-time code sent to your phone.",
  },
];

function SectionHeading({ id, title, lead }: { id: string; title: string; lead: string }) {
  return (
    <div>
      <h2 id={id} className={H2}>
        {title}
      </h2>
      <p className={LEAD}>{lead}</p>
    </div>
  );
}

export default function Home() {
  return (
    <>
      <SiteHeader>
        <div className="flex items-center gap-2">
          <Link href="/patient-login" className={buttonVariants({ variant: "ghost" })}>
            Sign in
          </Link>
          <Link href="/book" className={cn(buttonVariants(), "hidden sm:inline-flex")}>
            Book appointment
          </Link>
        </div>
      </SiteHeader>

      <main className="flex-1">
        {/* Hero */}
        <section aria-labelledby="hero-title" className="border-b bg-card">
          <div
            className={cn(
              WRAP,
              "grid items-center gap-10 py-12 sm:py-16 lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:gap-16 lg:py-20 xl:grid-cols-[minmax(0,1fr)_minmax(0,34rem)]",
            )}
          >
            <div className="min-w-0 animate-in duration-300 ease-out fade-in-0 slide-in-from-bottom-3 fill-mode-both">
              <p className="inline-flex items-center gap-2 rounded-full border border-status-avail-border bg-status-avail-bg px-3 py-1 text-xs font-semibold tracking-[0.02em] text-status-avail-fg">
                <CalendarCheck className="size-3.5" aria-hidden />
                Online booking for MediLink clinics
              </p>
              <h1
                id="hero-title"
                className="mt-5 max-w-[18ch] text-[2.25rem] leading-[1.15] font-bold tracking-[-0.025em] sm:text-5xl xl:text-[3.5rem]"
              >
                Book your doctor&apos;s appointment in three steps.
              </h1>
              <p className="mt-5 max-w-[52ch] text-[1.0625rem] leading-relaxed text-muted-foreground sm:text-lg">
                Pick an open time, add your details and confirm. See your doctor at the clinic or by video, with a reminder
                the day before.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/book" className={cn(buttonVariants({ size: "lg" }), "w-full gap-2 sm:w-auto")}>
                  Book an appointment
                  <ArrowRight className="size-4 transition-transform group-hover/button:translate-x-0.5" aria-hidden />
                </Link>
                <Link href="/patient-login" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-full sm:w-auto")}>
                  Sign in with your patient ID
                </Link>
              </div>
              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-muted-foreground">
                <li className="flex items-center gap-2">
                  <Building2 className="size-4 text-brand" aria-hidden /> In the clinic or by video
                </li>
                <li className="flex items-center gap-2">
                  <MessageSquareText className="size-4 text-brand" aria-hidden /> SMS or WhatsApp reminders
                </li>
                <li className="flex items-center gap-2">
                  <KeyRound className="size-4 text-brand" aria-hidden /> No password needed
                </li>
              </ul>
            </div>
            <BookingPreview className="mx-auto w-full max-w-md animate-in delay-100 duration-300 ease-out fade-in-0 slide-in-from-bottom-4 fill-mode-both lg:max-w-none" />
          </div>
        </section>

        {/* How booking works */}
        <section aria-labelledby="steps-title" className="py-16 sm:py-24">
          <div className={cn(WRAP, "space-y-10")}>
            <SectionHeading
              id="steps-title"
              title="How booking works"
              lead="Three short steps, one screen each. You can go back at any point and nothing you typed is lost."
            />
            <ol className="grid gap-4 md:grid-cols-3">
              {STEPS.map(({ icon: Icon, title, text }, index) => (
                <li key={title} className="flex flex-col rounded-2xl border bg-card p-6">
                  <div className="flex items-center justify-between">
                    <span className="flex size-12 items-center justify-center rounded-xl bg-brand-soft text-primary">
                      <Icon className="size-6" aria-hidden />
                    </span>
                    <span className="font-heading text-[2.5rem] leading-none font-bold text-border-strong tabular" aria-hidden>
                      {index + 1}
                    </span>
                  </div>
                  <h3 className="mt-5 text-lg font-semibold tracking-[-0.01em]">
                    <span className="sr-only">Step {index + 1}: </span>
                    {title}
                  </h3>
                  <p className="mt-2 leading-relaxed text-muted-foreground">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Visit types */}
        <section aria-labelledby="visits-title" className="border-y bg-card py-16 sm:py-24">
          <div className={cn(WRAP, "space-y-10")}>
            <SectionHeading
              id="visits-title"
              title="See your doctor in the clinic or from home"
              lead="Choose the visit type on the same screen where you pick your time."
            />
            <div className="grid gap-4 md:grid-cols-2">
              <article className="rounded-2xl border bg-background p-6 sm:p-8">
                <span className="flex size-12 items-center justify-center rounded-xl bg-brand-soft text-primary">
                  <Building2 className="size-6" aria-hidden />
                </span>
                <h3 className="mt-5 text-lg font-semibold tracking-[-0.01em]">In-clinic visit</h3>
                <p className="mt-2 max-w-[55ch] leading-relaxed text-muted-foreground">
                  Meet your doctor face to face for examinations, tests and anything that needs a hands-on check. Your
                  confirmation shows the clinic address and opening hours.
                </p>
                <p className="mt-5 inline-flex items-center gap-2 rounded-full border border-status-conf-border bg-status-conf-bg px-3 py-1 text-xs font-semibold tracking-[0.02em] text-status-conf-fg">
                  <Building2 className="size-3.5" aria-hidden /> {doctor.clinic.name}
                </p>
              </article>
              <article className="rounded-2xl border bg-background p-6 sm:p-8">
                <span className="flex size-12 items-center justify-center rounded-xl bg-status-video-bg text-status-video-fg">
                  <Video className="size-6" aria-hidden />
                </span>
                <h3 className="mt-5 text-lg font-semibold tracking-[-0.01em]">Video visit</h3>
                <p className="mt-2 max-w-[55ch] leading-relaxed text-muted-foreground">
                  Follow-ups, prescription refills and advice without the trip. You only need a quiet place and your
                  booked time.
                </p>
                <p className="mt-5 inline-flex items-center gap-2 rounded-full border border-status-video-border bg-status-video-bg px-3 py-1 text-xs font-semibold tracking-[0.02em] text-status-video-fg">
                  <Video className="size-3.5" aria-hidden /> Join from your phone or computer
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* After booking */}
        <section aria-labelledby="after-title" className="py-16 sm:py-24">
          <div className={cn(WRAP, "space-y-10")}>
            <SectionHeading
              id="after-title"
              title="After you book"
              lead="Your visit stays easy to find, easy to change and hard to forget."
            />
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {AFTER.map(({ icon: Icon, title, text }) => (
                <li key={title} className="rounded-2xl border bg-card p-6">
                  <span className="flex size-12 items-center justify-center rounded-xl bg-brand-soft text-primary">
                    <Icon className="size-6" aria-hidden />
                  </span>
                  <h3 className="mt-5 text-lg font-semibold tracking-[-0.01em]">{title}</h3>
                  <p className="mt-2 leading-relaxed text-muted-foreground">{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Close */}
        <section aria-labelledby="close-title" className="pb-16 sm:pb-24">
          <div className={cn(WRAP, "space-y-4")}>
            <div className="grid gap-8 rounded-2xl bg-primary p-6 text-primary-foreground sm:p-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:p-12">
              <div className="min-w-0">
                <h2 id="close-title" className={H2}>
                  Book your next appointment
                </h2>
                <p className="mt-3 max-w-[55ch] text-[1.0625rem] leading-relaxed">
                  New to MediLink? Register once to get your patient ID, then book in a few minutes whenever you need to.
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/book"
                  className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-full border-transparent bg-card text-foreground hover:bg-accent sm:w-auto")}
                >
                  Book an appointment
                </Link>
                <Link
                  href="/register"
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "lg" }),
                    "w-full border border-primary-foreground/60 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground sm:w-auto",
                  )}
                >
                  Register as a patient
                </Link>
              </div>
            </div>
            <p className="flex items-start gap-3 rounded-xl border bg-card p-4 text-sm leading-relaxed text-muted-foreground">
              <Phone className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
              <span>
                <strong className="font-semibold text-foreground">Emergency?</strong> Call your local emergency number now.
                Online booking is for routine and follow-up care.
              </span>
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t bg-card">
        <div className={cn(WRAP, "flex flex-col gap-6 py-8 sm:flex-row sm:items-center sm:justify-between")}>
          <p className="flex items-center gap-2 font-heading text-lg font-bold">
            <HeartPulse className="size-6 text-primary" aria-hidden />
            MediLink
          </p>
          <nav aria-label="Footer">
            <ul className="flex flex-wrap gap-x-2 gap-y-1">
              {[
                { href: "/book", label: "Book an appointment" },
                { href: "/patient-login", label: "Patient sign-in" },
                { href: "/register", label: "Register" },
                { href: "/recover-id", label: "Find my patient ID" },
                { href: "/login", label: "Staff sign-in", icon: IdCard },
              ].map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="inline-flex h-12 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-ring pointer-fine:h-10"
                  >
                    {Icon && <Icon className="size-4" aria-hidden />}
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </footer>
    </>
  );
}
