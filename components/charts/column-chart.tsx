"use client";

import { useState } from "react";
import { cn } from "cn";
import { formatCount, formatMoneyIn, formatPercent, formatRating } from "@/lib/format";

// Single-series column chart for counts over time (e.g. appointments per month). One colour
// (primary), 4 px rounded tops on a shared baseline, recessive gridlines, values labelled only on
// the latest and the peak column. Hover or keyboard focus shows a tooltip; "Show as table" gives
// the same numbers to screen readers and anyone who prefers a table.

export type Column = {
  key: string;
  /** Axis label, e.g. "Nov". */
  label: string;
  /** Tooltip / table label, e.g. "November 2026". */
  fullLabel: string;
  value: number;
  /** Extra tooltip line, e.g. "3 cancelled (12%)". */
  note?: string;
};

export type ValueFormat = "count" | "percent" | "money" | "rating";

function formatter(style: ValueFormat, currency: string) {
  if (style === "percent") return formatPercent;
  if (style === "money") return (n: number) => formatMoneyIn(n, currency);
  if (style === "rating") return formatRating;
  return formatCount;
}

/** A round axis maximum (1, 2, 5 × 10ⁿ) at or above `max`. */
function niceMax(max: number) {
  if (max <= 4) return 4;
  const power = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * power >= max) ?? 10;
  return step * power;
}

export function ColumnChart({
  data,
  unit,
  title,
  className,
  valueFormat = "count",
  currency = "LKR",
  firstColumnHeader = "Month",
  labelEvery = 1,
}: {
  data: Column[];
  /** Plural noun for the values, e.g. "appointments". */
  unit: string;
  /** Names the chart for screen readers and the table caption. */
  title: string;
  className?: string;
  /** How values are written (axis, labels, tooltip, table). Counts by default. */
  valueFormat?: ValueFormat;
  /** ISO currency code when valueFormat is "money". */
  currency?: string;
  /** Header of the first column in the table view. */
  firstColumnHeader?: string;
  /** Show every Nth axis label (counted from the last column) when columns are narrow. Phones halve it again. */
  labelEvery?: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const fmt = formatter(valueFormat, currency);
  // Money and percent keep the unit in the value itself; counts read "12 appointments".
  const withUnit = (n: number) => (valueFormat === "count" ? `${fmt(n)} ${unit}` : fmt(n));
  const top = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const peak = data.reduce((best, d, i) => (d.value > data[best].value ? i : best), 0);
  const labelled = new Set([data.length - 1, peak]);
  const ticks = [top, top / 2, 0];
  const empty = data.every((d) => d.value === 0);

  return (
    <div className={cn("space-y-3", className)}>
      <div className="relative grid grid-cols-[auto_minmax(0,1fr)] gap-x-2">
        {/* Y axis */}
        <div className="flex h-48 flex-col justify-between pb-0 text-right text-xs text-muted-foreground tabular" aria-hidden>
          {ticks.map((tick) => (
            <span key={tick} className="-translate-y-1/2 leading-none first:translate-y-0 last:translate-y-0">
              {valueFormat === "money" ? formatCount(tick) : fmt(tick)}
            </span>
          ))}
        </div>

        {/* Plot */}
        <div className="relative h-48" onMouseLeave={() => setActive(null)}>
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden>
            {ticks.map((tick) => (
              <span key={tick} className={cn("block border-t", tick === 0 ? "border-border-strong" : "border-dashed border-border")} />
            ))}
          </div>
          <ul className="relative flex h-full items-end gap-0.5" aria-label={title}>
            {data.map((d, i) => {
              const height = top ? (d.value / top) * 100 : 0;
              return (
                <li key={d.key} className="flex h-full min-w-0 flex-1 items-end">
                  <button
                    type="button"
                    className="group relative flex h-full w-full items-end justify-center rounded-t outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={`${d.fullLabel}: ${withUnit(d.value)}${d.note ? `, ${d.note}` : ""}`}
                    onMouseEnter={() => setActive(i)}
                    onFocus={() => setActive(i)}
                    onBlur={() => setActive(null)}
                  >
                    {labelled.has(i) && d.value > 0 && (
                      <span className="absolute -translate-y-5 text-xs font-semibold text-foreground tabular" style={{ bottom: `${height}%` }} aria-hidden>
                        {fmt(d.value)}
                      </span>
                    )}
                    <span
                      className={cn("block w-full max-w-10 rounded-t-[4px] bg-primary transition-opacity", active !== null && active !== i && "opacity-55")}
                      style={{ height: `${Math.max(height, d.value > 0 ? 1.5 : 0)}%` }}
                      aria-hidden
                    />
                  </button>
                </li>
              );
            })}
          </ul>

          {empty && (
            <p className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-sm text-muted-foreground">
              No {unit} in this period yet.
            </p>
          )}

          {active !== null && (
            <div
              role="status"
              className={cn(
                "pointer-events-none absolute -top-2 z-10 w-max max-w-[14rem] -translate-y-full rounded-lg border bg-popover px-3 py-2 text-sm shadow-sm",
                // Keep the tooltip inside the chart near either end.
                active < data.length / 4 ? "translate-x-0" : active >= (data.length * 3) / 4 ? "-translate-x-full" : "-translate-x-1/2",
              )}
              style={{ left: `${((active < data.length / 4 ? active : active >= (data.length * 3) / 4 ? active + 1 : active + 0.5) / data.length) * 100}%` }}
            >
              <p className="font-semibold">{data[active].fullLabel}</p>
              <p className="tabular">{withUnit(data[active].value)}</p>
              {data[active].note && <p className="text-muted-foreground tabular">{data[active].note}</p>}
            </div>
          )}
        </div>

        {/* X axis */}
        <span aria-hidden />
        <ul className="mt-1.5 flex gap-0.5 text-xs text-muted-foreground" aria-hidden>
          {data.map((d, i) => (
            <li key={d.key} className={cn("min-w-0 flex-1 overflow-visible text-center whitespace-nowrap", (data.length - 1 - i) % labelEvery !== 0 && "invisible", (data.length - 1 - i) % (labelEvery * 2) !== 0 && "max-sm:invisible")}>
              {d.label}
            </li>
          ))}
        </ul>
      </div>

      <details className="group text-sm">
        <summary className="inline-flex h-12 cursor-pointer items-center rounded-lg font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring pointer-fine:h-9">
          <span className="group-open:hidden">Show as table</span>
          <span className="hidden group-open:inline">Hide table</span>
        </summary>
        <div className="relative mt-2 max-h-72 overflow-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{title}</caption>
            <thead className="sticky top-0 bg-surface-subtle">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">{firstColumnHeader}</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold capitalize">{unit}</th>
                {data.some((d) => d.note) && <th scope="col" className="px-3 py-2 font-semibold">Details</th>}
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.map((d) => (
                <tr key={d.key}>
                  <th scope="row" className="px-3 py-2 font-normal">{d.fullLabel}</th>
                  <td className="px-3 py-2 text-right tabular">{fmt(d.value)}</td>
                  {data.some((x) => x.note) && <td className="px-3 py-2 text-muted-foreground tabular">{d.note ?? "-"}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
