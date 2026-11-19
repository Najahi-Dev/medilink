import { CalendarCheck, FileText, MessagesSquare, ShieldCheck } from "lucide-react";

// Brand panel beside patient sign-in on large screens: what the patient account is for, and why
// signing in with a code instead of a password keeps their health information safe.

const POINTS = [
  { icon: CalendarCheck, title: "Book in a minute", body: "Find a doctor at any MediLink clinic and choose a time that suits you." },
  { icon: MessagesSquare, title: "Reminders and messages", body: "Get reminders before each visit and chat with the clinic team." },
  { icon: FileText, title: "Your visit notes", body: "See the notes and medicines your doctor shares after each visit." },
];

export function PatientAside() {
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <p className="text-sm font-semibold tracking-[0.02em] text-primary-strong uppercase">Patient account</p>
        <h2 className="max-w-[18ch] text-[2.25rem] leading-[1.15] font-bold tracking-[-0.025em] text-balance">Your appointments, in one place.</h2>
        <p className="max-w-[48ch] text-lg leading-relaxed text-muted-foreground">One Patient ID for every MediLink clinic. No password to remember.</p>
      </div>
      <ul className="space-y-5">
        {POINTS.map(({ icon: Icon, title, body }) => (
          <li key={title} className="flex gap-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-primary-strong" aria-hidden>
              <Icon className="size-5" />
            </span>
            <span className="min-w-0">
              <span className="block font-semibold">{title}</span>
              <span className="block max-w-[44ch] text-muted-foreground">{body}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="flex max-w-[52ch] items-start gap-3 rounded-xl border bg-card p-4 text-sm text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
        <span>
          <span className="font-medium text-foreground">Private by design.</span> Only you, your doctors and your clinic&apos;s staff can see your health information, and every view is recorded.
        </span>
      </p>
    </div>
  );
}
