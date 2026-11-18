"use client";

import { createContext, useContext, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "cn";

// Light/dark switch for the theme preview. Applies `.dark` to a wrapper only (not <html>),
// and tells the live token readers below to re-read when the mode changes.

type Mode = "light" | "dark";
const ModeContext = createContext<Mode>("light");

export function ThemeScope({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<Mode>("light");
  return (
    <ModeContext.Provider value={mode}>
      <div className={cn(mode === "dark" && "dark")}>
        <div className="bg-background text-foreground">
          <div className="sticky top-0 z-10 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
            <div className="mx-auto flex w-full max-w-screen-2xl items-center justify-between gap-4 px-4 py-2 sm:px-6 lg:px-8">
              <p className="text-sm font-medium text-muted-foreground">Preview mode</p>
              <fieldset className="flex gap-2">
                <legend className="sr-only">Colour mode</legend>
                {(
                  [
                    ["light", "Light", Sun],
                    ["dark", "Dark", Moon],
                  ] as const
                ).map(([value, label, Icon]) => (
                  <label
                    key={value}
                    className={cn(
                      "flex h-12 cursor-pointer items-center gap-2 rounded-lg border border-border-strong bg-card px-4 text-sm font-medium pointer-fine:h-10",
                      "hover:border-brand hover:bg-accent",
                      "has-checked:border-2 has-checked:border-primary has-checked:bg-brand-soft has-checked:text-primary",
                      "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                    )}
                  >
                    <input
                      type="radio"
                      name="mode"
                      value={value}
                      checked={mode === value}
                      onChange={() => setMode(value)}
                      className="sr-only"
                    />
                    <Icon className="size-4" aria-hidden />
                    {label}
                  </label>
                ))}
              </fieldset>
            </div>
          </div>
          {children}
        </div>
      </div>
    </ModeContext.Provider>
  );
}

// ---------- Live token readers ----------

/** Reads a CSS custom property as resolved at `el` (so it reflects the current mode). */
function readVar(el: Element, name: string) {
  return getComputedStyle(el).getPropertyValue(`--${name}`).trim();
}

function parseHex(value: string): [number, number, number] | null {
  const m = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return null;
  const hex = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
}

function luminance([r, g, b]: [number, number, number]) {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG 2.1 contrast ratio between two hex colours, or null if either isn't hex. */
export function contrastRatio(a: string, b: string) {
  const ca = parseHex(a);
  const cb = parseHex(b);
  if (!ca || !cb) return null;
  const [hi, lo] = [luminance(ca), luminance(cb)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Prints the token's current value (e.g. "#0369a1"). */
export function TokenValue({ name }: { name: string }) {
  const mode = useContext(ModeContext);
  return (
    <span
      // key remounts on mode change so the ref callback re-reads after the class flips.
      key={mode}
      ref={(el) => {
        if (el) el.textContent = readVar(el, name) || "—";
      }}
      className="font-mono text-xs text-muted-foreground uppercase"
    />
  );
}

type Level = "AAA" | "AA" | "AA large / UI" | "Fail";

function level(ratio: number, min: number): Level {
  if (ratio >= 7) return "AAA";
  if (ratio >= 4.5) return "AA";
  if (ratio >= 3) return min <= 3 ? "AA large / UI" : "Fail";
  return "Fail";
}

/** Contrast of fg on bg, judged against `min` (4.5 for text, 3 for UI boundaries/icons). */
export function ContrastResult({ fg, bg, min }: { fg: string; bg: string; min: number }) {
  const mode = useContext(ModeContext);
  return (
    <span
      key={mode}
      ref={(el) => {
        if (!el) return;
        const ratio = contrastRatio(readVar(el, fg), readVar(el, bg));
        if (ratio === null) {
          el.textContent = "n/a";
          return;
        }
        const l = level(ratio, min);
        el.dataset.pass = String(l !== "Fail");
        el.textContent = `${ratio.toFixed(1)}:1 · ${l === "Fail" ? "Fails" : `Pass ${l}`}`;
      }}
      className={cn(
        "tabular inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-[0.02em] whitespace-nowrap",
        "data-[pass=true]:border-status-avail-border data-[pass=true]:bg-status-avail-bg data-[pass=true]:text-status-avail-fg",
        "data-[pass=false]:border-dashed data-[pass=false]:border-status-canc-border data-[pass=false]:bg-status-canc-bg data-[pass=false]:text-status-canc-fg",
      )}
    />
  );
}
