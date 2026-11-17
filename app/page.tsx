import Link from "next/link";
import { CalendarCheck, Clock, Video } from "lucide-react";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";
import { SiteHeader } from "@/components/site-header";

const FEATURES = [
  { icon: Clock, title: "Book in under a minute", text: "Pick a time that suits you — no phone queues." },
  { icon: Video, title: "In-clinic or video", text: "See your doctor in person or from home." },
  { icon: CalendarCheck, title: "Reminders included", text: "SMS or WhatsApp reminders the day before." },
];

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
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6 sm:py-20 lg:px-8">
        <h1 className="max-w-[18ch] text-[2.25rem] leading-[1.2] font-bold tracking-[-0.025em] sm:text-5xl">
          See the right doctor, at a time that works for you.
        </h1>
        <p className="mt-4 max-w-[55ch] text-[1.0625rem] leading-relaxed text-muted-foreground">
          Choose a specialist, pick an open slot and get instant confirmation — on any device.
        </p>
        <Link href="/book" className={cn(buttonVariants({ size: "lg" }), "mt-8 w-full sm:w-auto")}>
          Book an appointment
        </Link>
        <ul className="mt-14 grid gap-4 sm:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-2xl border bg-card p-5">
              <Icon className="size-6 text-brand" aria-hidden />
              <h2 className="mt-3 text-lg font-semibold">{title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
