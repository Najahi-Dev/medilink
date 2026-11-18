import type { LucideIcon } from "lucide-react";
import { cn } from "cn";
import { formatCount } from "@/lib/format";

// Small building blocks shared by every signed-in screen.

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl leading-tight font-bold tracking-[-0.02em] sm:text-[1.75rem]">{title}</h1>
        {description && <p className="mt-1 max-w-[65ch] text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Section({
  title,
  action,
  children,
  className,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("space-y-3", className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[1.375rem] font-semibold tracking-[-0.015em]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function StatTile({
  label,
  value,
  icon: Icon,
  hint,
}: {
  label: string;
  /** A count (formatted here) or text that is already formatted, e.g. "12.5%". */
  value: number | string;
  icon: LucideIcon;
  hint?: React.ReactNode;
}) {
  return (
    // Same height across a row: the label always reserves two lines, so values and hints line up
    // whether or not a label wraps.
    <div className="flex h-full flex-col rounded-xl border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="line-clamp-2 min-h-10 text-sm leading-5 font-medium text-muted-foreground">{label}</p>
        <Icon className="size-5 shrink-0 text-brand" aria-hidden />
      </div>
      <p className="tabular mt-1 text-3xl font-bold tracking-[-0.02em]">{typeof value === "number" ? formatCount(value) : value}</p>
      {hint && <div className="mt-auto pt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  action,
}: {
  icon: LucideIcon;
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card px-4 py-10 text-center">
      <Icon className="size-8 text-brand" aria-hidden />
      <p className="max-w-[45ch] text-muted-foreground">{title}</p>
      {action}
    </div>
  );
}
