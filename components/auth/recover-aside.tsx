import { IdCard, KeyRound, ShieldCheck, UserCheck } from "lucide-react";

// Brand panel beside "Recover your Patient ID" on large screens: the three steps, and why we ask
// for a code before showing the ID.

const STEPS = [
  { icon: UserCheck, title: "Confirm it's you", body: "Enter your NIC number and date of birth, exactly as on your NIC." },
  { icon: KeyRound, title: "Enter the code", body: "We send a 6-digit code to the mobile number or email you registered with." },
  { icon: IdCard, title: "See your Patient ID", body: "Your ID appears on screen, and we send you a copy to keep." },
];

export function RecoverAside() {
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <p className="text-sm font-semibold tracking-[0.02em] text-primary-strong uppercase">Patient ID recovery</p>
        <h2 className="max-w-[18ch] text-[2.25rem] leading-[1.15] font-bold tracking-[-0.025em] text-balance">Forgot your Patient ID? It happens.</h2>
        <p className="max-w-[48ch] text-lg leading-relaxed text-muted-foreground">Get it back in about a minute. You don&apos;t need to call the clinic.</p>
      </div>
      <ol className="space-y-5">
        {STEPS.map(({ icon: Icon, title, body }, i) => (
          <li key={title} className="flex gap-4">
            <span className="relative flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-primary-strong" aria-hidden>
              <Icon className="size-5" />
              <span className="tabular absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{i + 1}</span>
            </span>
            <span className="min-w-0">
              <span className="block font-semibold">{title}</span>
              <span className="block max-w-[44ch] text-muted-foreground">{body}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="flex max-w-[52ch] items-start gap-3 rounded-xl border bg-card p-4 text-sm text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
        <span>
          <span className="font-medium text-foreground">Why the code?</span> Your Patient ID opens your health record, so we only show it once we know it&apos;s really you.
        </span>
      </p>
    </div>
  );
}
