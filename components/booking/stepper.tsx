import { Check } from "lucide-react";
import { cn } from "cn";

const STEPS = ["Time", "Details", "Confirm"];

export function Stepper({ step }: { step: number }) {
  return (
    <nav aria-label="Booking progress">
      <ol className="grid grid-cols-3 gap-2 sm:gap-3">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const done = n < step;
          const current = n === step;
          return (
            <li key={label} aria-current={current ? "step" : undefined} className="min-w-0">
              <div className={cn("h-1.5 rounded-full", n <= step ? "bg-primary" : "bg-border")} />
              <div
                className={cn(
                  "mt-2 flex items-center gap-1.5 text-xs font-medium sm:text-sm",
                  current ? "text-foreground" : "text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "tabular flex size-5 shrink-0 items-center justify-center rounded-full text-[0.6875rem]",
                    done || current ? "bg-primary text-primary-foreground" : "bg-muted",
                  )}
                  aria-hidden
                >
                  {done ? <Check className="size-3" /> : n}
                </span>
                <span className="truncate">{label}</span>
                {done && <span className="sr-only">(completed)</span>}
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
