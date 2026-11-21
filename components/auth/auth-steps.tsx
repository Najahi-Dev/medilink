import { Lock } from "lucide-react";
import { cn } from "cn";

// Small pieces shared by the patient auth flows (sign in, recover Patient ID).

/** "Step 2 of 3" with a segmented progress bar. */
export function StepLabel({ n, total }: { n: number; total: number }) {
  return (
    <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.02em] text-muted-foreground uppercase">
      <span className="flex gap-1" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={cn("h-1.5 w-6 rounded-full", i < n ? "bg-primary" : "bg-border-strong")} />
        ))}
      </span>
      Step <span className="tabular">{n}</span> of <span className="tabular">{total}</span>
    </p>
  );
}

/** Calm reassurance at the foot of a step. */
export function SecureNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 border-t pt-4 text-xs text-muted-foreground">
      <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/** Icon tile + step label + heading + intro, the top of every step. */
export function StepHeader({
  icon: Icon,
  step,
  total,
  title,
  headingRef,
  children,
}: {
  icon: typeof Lock;
  step: number;
  total: number;
  title: string;
  headingRef?: React.Ref<HTMLHeadingElement>;
  children?: React.ReactNode;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-primary-strong" aria-hidden>
          <Icon className="size-6" />
        </span>
        <StepLabel n={step} total={total} />
      </div>
      <div>
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl leading-tight font-bold tracking-[-0.02em] outline-none sm:text-[1.75rem]">
          {title}
        </h1>
        {children && <p className="mt-1.5 max-w-[60ch] text-muted-foreground">{children}</p>}
      </div>
    </div>
  );
}
