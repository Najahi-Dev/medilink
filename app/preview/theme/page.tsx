import type { Metadata } from "next";
import { CalendarCheck, Check, Moon, Sun, Sunrise } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { StatusBadge } from "@/components/status-badge";
import { ContrastResult, ThemeScope, TokenValue } from "@/components/preview/theme-scope";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// Internal reference for the finalized theme (Clinical Trust) — colours, fonts, type scale.
// Values are read live from app/globals.css, so this page can't drift from the real tokens.
export const metadata: Metadata = {
  title: "Theme preview - MediLink",
  robots: { index: false, follow: false },
};

type Token = { name: string; label: string; use: string };

const PALETTE: { group: string; note: string; tokens: Token[] }[] = [
  {
    group: "Surfaces - 60 %",
    note: "Neutral canvas, cards and wells. Most of every screen.",
    tokens: [
      { name: "background", label: "Background", use: "Page canvas" },
      { name: "card", label: "Card", use: "Cards, sheets, bars" },
      { name: "surface-subtle", label: "Surface subtle", use: "Hover wells, table heads" },
      { name: "muted", label: "Muted", use: "Skeletons, subtle fills" },
      { name: "border", label: "Border", use: "Dividers" },
      { name: "border-strong", label: "Border strong", use: "Interactive outlines" },
    ],
  },
  {
    group: "Text",
    note: "Two text colours only. Slate-400 is reserved for disabled content.",
    tokens: [
      { name: "foreground", label: "Foreground", use: "Primary text" },
      { name: "muted-foreground", label: "Muted foreground", use: "Secondary text, hints" },
    ],
  },
  {
    group: "Brand & structure - 40 %",
    note: "Primary actions, navigation, selected states, focus rings, icons.",
    tokens: [
      { name: "primary", label: "Primary", use: "Primary action, selected" },
      { name: "brand", label: "Brand", use: "Icons, borders, focus - never a fill behind white text" },
      { name: "brand-hover", label: "Brand hover", use: "Hover on primary" },
      { name: "brand-soft", label: "Brand soft", use: "Selected tint, active nav" },
      { name: "accent", label: "Accent", use: "Hover tint" },
      { name: "ring", label: "Ring", use: "Focus ring" },
    ],
  },
  {
    group: "Feedback",
    note: "Calm, never pure red.",
    tokens: [
      { name: "destructive", label: "Destructive", use: "Destructive actions, errors" },
      { name: "available", label: "Available", use: "Availability dot only - not text" },
    ],
  },
  {
    group: "Charts",
    note: "Categorical series order.",
    tokens: [1, 2, 3, 4, 5].map((n) => ({ name: `chart-${n}`, label: `Chart ${n}`, use: `Series ${n}` })),
  },
];

const STATUSES = [
  { key: "avail", status: "available", label: "Available", cue: "Open circle" },
  { key: "conf", status: "confirmed", label: "Confirmed", cue: "Check + 2 px border" },
  { key: "pend", status: "pending", label: "Pending", cue: "Clock + dashed border" },
  { key: "canc", status: "cancelled", label: "Cancelled", cue: "X + strikethrough" },
  { key: "booked", status: "booked", label: "Booked", cue: "Ban icon, not-allowed" },
  { key: "video", status: "video", label: "Video visit", cue: "Video icon" },
] as const;

const CONTRAST: { fg: string; bg: string; min: number; use: string }[] = [
  { fg: "foreground", bg: "background", min: 4.5, use: "Body text on page" },
  { fg: "foreground", bg: "card", min: 4.5, use: "Body text on cards" },
  { fg: "muted-foreground", bg: "background", min: 4.5, use: "Secondary text on page" },
  { fg: "muted-foreground", bg: "card", min: 4.5, use: "Secondary text on cards" },
  { fg: "primary-foreground", bg: "primary", min: 4.5, use: "Primary button label" },
  { fg: "primary", bg: "brand-soft", min: 4.5, use: "Active nav / selected chip" },
  { fg: "accent-foreground", bg: "accent", min: 4.5, use: "Hover tint text" },
  { fg: "destructive", bg: "card", min: 4.5, use: "Error text" },
  { fg: "brand", bg: "card", min: 3, use: "Icons, focus ring (UI)" },
  { fg: "border-strong", bg: "card", min: 3, use: "Input / slot outline (UI)" },
  ...STATUSES.map((s) => ({
    fg: `status-${s.key}-fg`,
    bg: `status-${s.key}-bg`,
    min: 4.5,
    use: `${s.label} badge text`,
  })),
];

const TYPE_SCALE = [
  {
    role: "Display / hero",
    spec: "Jakarta 700 · 36 px (48 px sm+) · 1.2 · −0.025em",
    className: "font-heading text-[2.25rem] leading-[1.2] font-bold tracking-[-0.025em] sm:text-5xl",
    sample: "See the right doctor, sooner.",
  },
  {
    role: "H1 · page title",
    spec: "Jakarta 700 · 24 → 28 px · −0.02em",
    className: "font-heading text-2xl leading-tight font-bold tracking-[-0.02em] sm:text-[1.75rem]",
    sample: "Review & confirm",
  },
  {
    role: "H2 · section",
    spec: "Jakarta 600 · 22 px · −0.015em",
    className: "font-heading text-[1.375rem] font-semibold tracking-[-0.015em]",
    sample: "Upcoming appointments",
  },
  {
    role: "H3 · card / doctor name",
    spec: "Jakarta 600 · 18 px · −0.01em",
    className: "font-heading text-lg font-semibold tracking-[-0.01em]",
    sample: "Dr. Elena Reyes, MBBS, MD",
  },
  {
    role: "Body large · intake questions",
    spec: "Inter 400 · 17 px · 1.625",
    className: "text-[1.0625rem] leading-relaxed",
    sample: "Tell us briefly what you'd like to discuss so your doctor can prepare.",
  },
  {
    role: "Body / inputs",
    spec: "Inter 400 · 16 px · 1.5",
    className: "text-base",
    sample: "Your appointment is confirmed. We'll send a reminder the day before.",
  },
  {
    role: "UI label / time slot",
    spec: "Inter 500 · 14 px · +0.005em · tabular",
    className: "tabular text-sm font-medium tracking-[0.005em]",
    sample: "09:30 · 10:00 · 10:30 · 11:00",
  },
  {
    role: "Caption / pill",
    spec: "Inter 600 · 12 px · +0.02em · tabular (minimum size)",
    className: "tabular text-xs font-semibold tracking-[0.02em]",
    sample: "3 OPEN · ★ 4.9 (128)",
  },
  {
    role: "Mono · references only",
    spec: "JetBrains Mono 400 · booking refs, MRNs, invoice IDs",
    className: "font-mono text-base",
    sample: "APT-8492-X · MRN-004512",
  },
];

const FONTS = [
  {
    name: "Plus Jakarta Sans",
    token: "font-heading",
    role: "Headings h1–h4 (600/700)",
    className: "font-heading",
    weights: [
      { w: "font-semibold", label: "600 Semibold" },
      { w: "font-bold", label: "700 Bold" },
    ],
  },
  {
    name: "Inter",
    token: "font-sans",
    role: "Body, UI, data",
    className: "font-sans",
    weights: [
      { w: "font-normal", label: "400 Regular" },
      { w: "font-medium", label: "500 Medium" },
      { w: "font-semibold", label: "600 Semibold" },
      { w: "font-bold", label: "700 Bold" },
    ],
  },
  {
    name: "JetBrains Mono",
    token: "font-mono",
    role: "Booking references, MRNs, invoice IDs",
    className: "font-mono",
    weights: [
      { w: "font-normal", label: "400 Regular" },
      { w: "font-semibold", label: "600 Semibold" },
    ],
  },
];

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-[1.375rem] font-semibold tracking-[-0.015em]">{title}</h2>
        {description && <p className="mt-1 max-w-[65ch] text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function Swatch({ token }: { token: Token }) {
  return (
    <li className="overflow-hidden rounded-xl border bg-card">
      <div className="h-16 border-b" style={{ background: `var(--${token.name})` }} />
      <div className="space-y-0.5 p-3">
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate text-sm font-semibold">{token.label}</p>
          <TokenValue name={token.name} />
        </div>
        <p className="font-mono text-xs break-all text-muted-foreground">--{token.name}</p>
        <p className="text-xs text-muted-foreground">{token.use}</p>
      </div>
    </li>
  );
}

export default function ThemePreview() {
  return (
    <>
      <SiteHeader />
      <ThemeScope>
        <main className="mx-auto w-full max-w-screen-2xl flex-1 space-y-12 px-4 py-10 sm:px-6 lg:px-8">
          <header className="space-y-2">
            <h1 className="text-2xl leading-tight font-bold tracking-[-0.02em] sm:text-[1.75rem]">
              Theme preview - Clinical Trust
            </h1>
            <p className="max-w-[65ch] text-muted-foreground">
              The finalized colour tokens, fonts and type scale from{" "}
              <code className="font-mono text-sm">app/globals.css</code>. Values and contrast ratios are read live,
              so switch to dark to check that mode too.
            </p>
          </header>

          {/* ---------- Colour ---------- */}
          <Section title="60 / 40 balance" description="How much of a typical screen each colour family should cover.">
            <div className="flex h-14 overflow-hidden rounded-xl border" aria-hidden>
              <div className="flex flex-[6] items-center bg-card px-3 text-sm font-medium">60 % neutral</div>
              <div className="flex flex-[4] items-center bg-primary px-3 text-sm font-medium text-primary-foreground">40 % brand</div>
            </div>
            <p className="sr-only">60 percent neutral surfaces, 40 percent brand.</p>
          </Section>

          {PALETTE.map(({ group, note, tokens }) => (
            <Section key={group} title={group} description={note}>
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-3">
                {tokens.map((t) => (
                  <Swatch key={t.name} token={t} />
                ))}
              </ul>
            </Section>
          ))}

          <Section
            title="Appointment status"
            description="Each status is tint + border + text colour, plus a second cue that isn't colour."
          >
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-3">
              {STATUSES.map((s) => (
                <li key={s.key} className="space-y-3 rounded-xl border bg-card p-3">
                  <StatusBadge status={s.status} />
                  <div className="flex gap-1" aria-hidden>
                    {(["bg", "border", "fg"] as const).map((part) => (
                      <span
                        key={part}
                        className="h-6 flex-1 rounded border"
                        style={{ background: `var(--status-${s.key}-${part})` }}
                      />
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">{s.cue}</p>
                </li>
              ))}
            </ul>
          </Section>

          <Section
            title="Contrast checks"
            description="WCAG 2.1 AA: 4.5:1 for text, 3:1 for icons and control outlines. Body text aims for AAA (7:1)."
          >
            <ul className="divide-y rounded-xl border bg-card">
              {CONTRAST.map((c) => (
                <li key={`${c.fg}-${c.bg}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3 sm:flex-nowrap">
                  <span
                    className="flex h-10 w-16 shrink-0 items-center justify-center rounded-lg border text-sm font-semibold"
                    style={{ background: `var(--${c.bg})`, color: `var(--${c.fg})` }}
                    aria-hidden
                  >
                    Aa
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{c.use}</p>
                    <p className="font-mono text-xs break-all text-muted-foreground">
                      {c.fg} on {c.bg} · min {c.min}:1
                    </p>
                  </div>
                  <ContrastResult fg={c.fg} bg={c.bg} min={c.min} />
                </li>
              ))}
            </ul>
          </Section>

          {/* ---------- Type ---------- */}
          <Section title="Fonts" description="Loaded with next/font. Never add other families.">
            <ul className="grid gap-3 lg:grid-cols-3">
              {FONTS.map((f) => (
                <li key={f.name} className="space-y-4 rounded-xl border bg-card p-5">
                  <div>
                    <p className={`${f.className} text-[2.5rem] leading-none font-semibold`}>Aa</p>
                    <h3 className="mt-3 text-lg font-semibold tracking-[-0.01em]">{f.name}</h3>
                    <p className="text-sm text-muted-foreground">
                      <code className="font-mono">{f.token}</code> · {f.role}
                    </p>
                  </div>
                  <ul className="space-y-1.5">
                    {f.weights.map(({ w, label }) => (
                      <li key={w} className={`${f.className} ${w} break-words`}>
                        {label} - Book with confidence
                      </li>
                    ))}
                  </ul>
                  <p className={`${f.className} tabular text-sm break-all text-muted-foreground`}>
                    ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789
                  </p>
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Type scale" description="Use these exact roles; one h1 per screen.">
            <ul className="divide-y rounded-xl border bg-card">
              {TYPE_SCALE.map((t) => (
                <li key={t.role} className="grid gap-2 p-4 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-6">
                  <div>
                    <p className="text-sm font-semibold">{t.role}</p>
                    <p className="text-xs text-muted-foreground">{t.spec}</p>
                  </div>
                  <p className={`${t.className} min-w-0 break-words`}>{t.sample}</p>
                </li>
              ))}
            </ul>
          </Section>

          <Section
            title="Tabular numerals"
            description="Every time, date, price, count and countdown uses the tabular utility so digits line up."
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border bg-card p-4">
                <p className="text-xs font-semibold tracking-[0.02em] text-muted-foreground">Proportional (avoid)</p>
                <p className="mt-2 text-2xl font-semibold">
                  11:11
                  <br />
                  08:00
                </p>
              </div>
              <div className="rounded-xl border bg-card p-4">
                <p className="text-xs font-semibold tracking-[0.02em] text-muted-foreground">
                  <code className="font-mono">tabular</code> (use)
                </p>
                <p className="tabular mt-2 text-2xl font-semibold">
                  11:11
                  <br />
                  08:00
                </p>
              </div>
            </div>
          </Section>

          {/* ---------- In use ---------- */}
          <Section title="Components in this theme">
            <div className="space-y-6 rounded-2xl border bg-card p-4 sm:p-6">
              <div className="flex flex-wrap gap-2">
                <Button size="lg">
                  <CalendarCheck aria-hidden />
                  Confirm appointment
                </Button>
                <Button variant="outline" size="lg">
                  Back
                </Button>
                <Button variant="secondary" size="lg">
                  Secondary
                </Button>
                <Button variant="ghost" size="lg">
                  Ghost
                </Button>
                <Button variant="destructive" size="lg">
                  Cancel appointment
                </Button>
                <Button variant="link" size="lg">
                  Link
                </Button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="pv-phone">Mobile number</Label>
                  <Input id="pv-phone" type="tel" inputMode="tel" autoComplete="off" placeholder="07X XXX XXXX" />
                  <p className="text-sm text-muted-foreground">We text your booking confirmation here.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pv-invalid">Date of birth</Label>
                  <Input id="pv-invalid" inputMode="numeric" defaultValue="31/02" aria-invalid aria-describedby="pv-invalid-msg" />
                  <p id="pv-invalid-msg" className="rounded-lg bg-status-canc-bg px-3 py-2 text-sm text-status-canc-fg">
                    Enter a real date of birth, e.g. 04 / 09 / 1986.
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-2 flex items-center gap-2 text-sm font-medium">
                  <Sunrise className="size-4 text-brand" aria-hidden /> Morning
                  <span className="tabular text-xs text-muted-foreground">3 open</span>
                </p>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2">
                  <span className="tabular flex h-12 items-center justify-center rounded-lg border border-border-strong bg-card text-sm font-medium">
                    09:00
                  </span>
                  <span className="tabular flex h-12 items-center justify-center gap-1 rounded-lg border-2 border-primary bg-primary text-sm font-medium text-primary-foreground">
                    <Check className="size-4" aria-hidden /> 09:30
                  </span>
                  <span className="tabular flex h-12 items-center justify-center rounded-lg border border-brand bg-accent text-sm font-medium text-accent-foreground">
                    10:00
                  </span>
                  <span className="tabular flex h-12 cursor-not-allowed items-center justify-center rounded-lg border border-status-booked-border bg-status-booked-bg text-sm font-medium text-status-booked-fg line-through">
                    10:30
                  </span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">Default · Selected · Hover · Unavailable</p>
              </div>
            </div>
          </Section>

          <Section title="Radius & elevation" description="Flat by default: border plus at most shadow-sm.">
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["rounded-lg", "Inputs, slots"],
                ["rounded-xl", "Cards, options"],
                ["rounded-2xl", "Primary panels"],
                ["rounded-full", "Pills, badges"],
              ].map(([r, use]) => (
                <li key={r} className="space-y-2">
                  <div className={`${r} h-20 border bg-card shadow-sm`} />
                  <p className="font-mono text-xs">{r}</p>
                  <p className="text-xs text-muted-foreground">{use}</p>
                </li>
              ))}
            </ul>
          </Section>

          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Sun className="size-4" aria-hidden />
            <Moon className="size-4" aria-hidden />
            Every token has a light and a dark value - check both before adding a new colour pair.
          </p>
        </main>
      </ThemeScope>
    </>
  );
}
