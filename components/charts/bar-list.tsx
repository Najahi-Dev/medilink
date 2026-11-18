import { cn } from "cn";
import { formatCount } from "@/lib/format";

// Ranked horizontal bars for a short list (≤ 8 rows): clinics, roles, services. One colour
// (primary) on a neutral track; the name and the exact value are always written next to the bar,
// so nothing depends on reading the bar length or the colour. No JavaScript.

export type BarItem = { key: string; label: string; detail?: string; value: number; valueText?: string };

export function BarList({ items, unit, title, className }: { items: BarItem[]; unit: string; title: string; className?: string }) {
  const max = Math.max(0, ...items.map((item) => item.value));
  return (
    <ul className={cn("space-y-3", className)} aria-label={title}>
      {items.map((item) => (
        <li key={item.key} className="min-w-0" title={`${item.label}: ${item.valueText ?? formatCount(item.value)} ${unit}`}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">
              <span className="font-medium">{item.label}</span>
              {item.detail && <span className="ml-1.5 font-mono text-xs text-muted-foreground">{item.detail}</span>}
            </span>
            <span className="shrink-0 font-semibold tabular">
              {item.valueText ?? formatCount(item.value)}
              <span className="sr-only"> {unit}</span>
            </span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-subtle" aria-hidden>
            <div className="h-full rounded-full bg-primary" style={{ width: `${max ? Math.max((item.value / max) * 100, item.value > 0 ? 2 : 0) : 0}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
