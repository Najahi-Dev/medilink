# MediLink UI/UX Rules (for AI agents and humans)

These rules are **binding** for every screen, component and copy change in this repo. They condense
the MediLink UI/UX Design Specification v1.0 plus decisions made while implementing it. When a rule
here conflicts with a generic design habit, a library default or a third-party skill, **this file wins**.

Keywords: **MUST** / **NEVER** = hard rule, never trade off. **SHOULD** = default; deviate only with a
stated reason in the PR/commit.

---

## 0. Non-negotiables (check every change against these)

1. **Mobile-first and responsive on every device** — 320 px phones through 1920 px desktops, portrait and landscape. No horizontal page scroll at any width.
2. **Touch targets ≥ 48 × 48 px** on touch devices, with ≥ 8 px between targets.
3. **Inputs render at ≥ 16 px** at every breakpoint (prevents iOS Safari auto-zoom).
4. **Colors come from tokens only.** No raw hex/rgb/oklch or default Tailwind palette colors (`sky-600`, `red-500`…) in components.
5. **WCAG 2.1 AA minimum**: text contrast ≥ 4.5:1 (≥ 3:1 for ≥ 24 px or ≥ 19 px bold, and for UI boundaries/icons). Body text and clinical identifiers aim for AAA (7:1).
6. **Status is never color-only** — always color + icon and/or border style/strikethrough + text.
7. **Tabular numerals** (`tabular` utility) on every time, date, price, rating, count, queue number and countdown.
8. **Calm tone**: no pure/saturated red (`#FF0000`), no alarmist copy, no bouncy or attention-grabbing motion in clinical flows.
9. **Respect `prefers-reduced-motion`.**
10. **Keyboard + screen-reader operable**: visible focus, logical order, semantic HTML first, ARIA only when native semantics are impossible.
11. **Use existing components and tokens before creating new ones** (`components/ui/*`, `components/status-badge.tsx`, `lib/format.ts`).
12. **Verify in a browser at 320, 390, 820 and 1280 px** before calling UI work done.

---

## 1. Stack and where things live

| Concern | Use | Location |
| --- | --- | --- |
| Styling | Tailwind CSS v4 (CSS-first config, no `tailwind.config`) | `app/globals.css` (`@theme inline`, `:root`, `.dark`) |
| Components | shadcn/ui, style `base-nova` (built on **Base UI**, not Radix) | `components/ui/*` — add with `npx shadcn@latest add <name>` |
| Class merging | `cn` from the `cn` package | `import { cn } from "cn"` |
| Variants | `cva` from `class-variance-authority` | see `components/ui/button.tsx`, `components/status-badge.tsx` |
| Icons | `lucide-react` only. **NEVER** emoji as UI icons | — |
| App motion | `motion` (Framer Motion's successor) | `import { motion, AnimatePresence } from "motion/react"` |
| Marketing motion | GSAP + `@gsap/react` | `import { gsap, useGSAP } from "@/lib/gsap"` (registers plugins once) |
| Formatting | Locale/currency helpers | `lib/format.ts` (`LOCALE`, `CURRENCY`, `formatMinutes`, `formatMoney`…) |
| Current time on client | `useNow()` | `lib/use-now.ts` |
| Fonts | `next/font/google` | `app/layout.tsx` |
| Logo | `<Logo />` (symbol + wordmark) / `<LogoMark />` (symbol only); colours from `logo-mark` / `logo-text` tokens. **NEVER** redraw it or use an icon in its place | `components/brand/logo.tsx` (source art: `MediLink_logo/`) |

**Next.js 16 note:** this is not the Next.js in most training data. Read `node_modules/next/dist/docs/`
before using an unfamiliar API. Cache Components are enabled (see §12).

After installing a shadcn component, **re-apply the touch sizing rules** (§3.3) — upstream defaults
(e.g. `h-8` buttons, `md:text-sm` inputs) violate them.

---

## 2. Visual system

### 2.1 Color — 60 / 40

- **60 % neutral surfaces**: `bg-background` (page), `bg-card` (surfaces), `bg-surface-subtle` / `bg-muted` (hover, wells).
- **40 % brand/structure**: `primary`, `brand`, `ring`, `accent` — primary actions, navigation, active/selected states, focus rings, icons.
- There is **no separate conversion/CTA colour**. The main action on a screen (e.g. "Confirm appointment", "Book an appointment") is the default filled `Button` (`primary`). Keep one filled button per view; secondary actions use `outline` / `ghost`.

| Token (Tailwind class stem) | Light value | Use |
| --- | --- | --- |
| `background` | `#F8FAFC` | page canvas |
| `card` | `#FFFFFF` | cards, sheets, bars |
| `surface-subtle`, `muted` | `#F1F5F9` | subtle fills, hover wells, skeletons |
| `border` / `border-strong` | `#E2E8F0` / `#CBD5E1` | dividers / interactive outlines |
| `foreground` | `#0F172A` | primary text |
| `muted-foreground` | `#475569` | secondary text (7.5:1 — OK for body text) |
| `primary` | `#0369A1` (sky-700) | filled buttons, selected states — white text 5.9:1 |
| `brand` | `#0284C7` (sky-600) | icons, borders, focus — **NEVER** as a fill behind white text (4.1:1 fails) |
| `brand-soft`, `accent` | `#E0F2FE`, `#F0F9FF` | selected/hover tints |
| `available` | `#10B981` | availability dot only (not text) |
| `destructive` | `#BE123C` | destructive actions/errors (rose-700, not pure red) |

Rules:
- **MUST** use semantic tokens (`bg-primary`, `text-muted-foreground`, `border-border-strong`…). If a needed color has no token, add one to `:root`, `.dark` and `@theme inline` in `globals.css` — don't inline it.
- `#94A3B8` (slate-400, 2.6:1) is allowed **only** for disabled/unavailable content. Helper text and placeholders use `muted-foreground`.
- Every new token **MUST** get a `.dark` value. Dark mode is class-based (`.dark` on `<html>`).
- Theme archetypes (Clinical Trust default; Calm Wellness; Warm Specialty) are implemented by swapping token values, never by changing component classes.

### 2.2 Appointment / slot status tokens

Always render statuses with `<StatusBadge status="…">` (`components/status-badge.tsx`) or the same token
set. Each status = tint bg + border + fg + **a non-color cue**:

| Status | Tokens (`*-bg`, `*-border`, `*-fg`) | Required second cue |
| --- | --- | --- |
| Available | `status-avail-*` | open circle icon / clean time |
| Selected / Confirmed | `status-conf-*` | check icon + 2 px border |
| Pending / Waitlisted | `status-pend-*` | clock icon + **dashed** border |
| Cancelled / No-show | `status-canc-*` | X icon + **strikethrough** |
| Booked / Unavailable | `status-booked-*` | strikethrough, `aria-disabled`, `cursor-not-allowed` |
| Telehealth / Video | `status-video-*` | video icon |

Admin calendar blocks: 4 px solid left border in the status `*-fg`/`*-border` color + ~10 % tint fill.

### 2.3 Typography

Fonts (wired in `app/layout.tsx` → `@theme`):
- `font-heading` — Plus Jakarta Sans 600/700. `h1–h4` get it automatically.
- `font-sans` — Inter. All body, UI, data.
- `font-mono` — JetBrains Mono. **Only** booking references (`APT-8492-X`), MRNs, invoice IDs.

| Role | Classes | Notes |
| --- | --- | --- |
| Display / hero | `text-[2.25rem] leading-[1.2] font-bold tracking-[-0.025em]` (may grow to `sm:text-5xl` on marketing) | |
| H1 page title | `text-2xl sm:text-[1.75rem] leading-tight font-bold tracking-[-0.02em]` | one `h1` per page/step |
| H2 section | `text-[1.375rem] font-semibold tracking-[-0.015em]` (or `text-base font-semibold` for in-form section labels) | |
| H3 card / doctor name | `text-lg font-semibold tracking-[-0.01em]` | |
| Body large (intake questions) | `text-[1.0625rem] leading-relaxed` | |
| Body / inputs | `text-base` (16 px), line-height 1.5 | |
| UI label / time slot | `text-sm font-medium tracking-[0.005em] tabular` | |
| Caption / pill | `text-xs font-semibold tracking-[0.02em] tabular` | minimum size anywhere: 12 px |

Rules:
- **MUST** apply `tabular` to numbers that update, align in columns, or sit in calendars/slots/prices.
- Long-form instructions **MUST** be constrained to `max-w-[55ch]`–`max-w-[70ch]`.
- Headings use `text-balance` (global). Don't justify text. Don't use all-caps for sentences.
- **NEVER** go below 16 px for inputs/selects/textareas — the global rule in `globals.css` enforces it; don't override with `text-sm` on form fields.

### 2.4 Spacing, radius, elevation

- 4 px grid (Tailwind spacing). Page gutters: `px-4 sm:px-6 lg:px-8`. Content max width: `max-w-screen-2xl` for the signed-in AppShell (sidebar already takes 16 rem) and public pages (header and content share it so they line up), `max-w-xl` for single-column confirmation/success screens.
- Vertical rhythm: `space-y-6`–`space-y-8` between sections; `gap-2` (8 px) minimum between adjacent tap targets.
- Radius: inputs/slots `rounded-lg`, cards/options `rounded-xl`, primary panels `rounded-2xl`, pills `rounded-full`.
- Elevation: flat by default — `border` + at most `shadow-sm`. Floating/sticky bars may use a soft upward shadow. No heavy drop shadows, no glassmorphism except the sticky bottom bar's subtle `backdrop-blur`.

---

## 3. Responsive & device rules

### 3.1 Approach
- **Mobile-first**: write base classes for the smallest phone, then layer `sm:` (640), `md:` (768), `lg:` (1024), `xl:` (1280). Never design desktop first and squeeze down.
- **Supported range**: 320 px wide (iPhone SE / small Android) → 1920 px+. Also phone landscape (~ 640–900 × 360–430) and tablets in both orientations.
- **NEVER** cause horizontal page scroll. Grid/flex children that contain scrollers or long text **MUST** have `min-w-0`. Long strings (addresses, emails) use `break-words` or `truncate` + full value elsewhere.
- Prefer intrinsic layouts over breakpoint juggling: `grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))]`, `flex-wrap`, `min()`/`clamp()`.
- Intentional horizontal scrollers (e.g. date strip) bleed edge-to-edge on phones (`-mx-4 px-4`), use `snap-x`, hide the scrollbar (`scrollbar-none`) and **MUST** provide visible prev/next buttons for mouse users (`pointer-fine:flex`).

### 3.2 Layout patterns
- **Booking/forms**: single column on phones; on `lg:` a main column + sticky sidebar summary `lg:grid-cols-[minmax(0,1fr)_22rem]`.
- **Primary action placement**: below `lg`, the primary action lives in a **fixed bottom bar** (thumb zone) with `pb-safe`; page content gets enough bottom padding (`pb-44 sm:pb-36`) so nothing hides behind it. On `lg+`, it lives in the sidebar. At `sm`–`md` (large phones in landscape, tablets) the bar goes horizontal (summary left, button right) to save height.
- Dialogs on phones become bottom sheets/drawers; popovers that hold forms become sheets on touch devices.
- Tables: on phones, convert rows to stacked cards or allow a contained horizontal scroll inside the card — never page-level overflow.
- Use `min-h-dvh` (not `100vh`) for full-height layouts, so mobile browser toolbars don't cause jumps.

### 3.3 Input-device rules (size by pointer, not only by width)
- Touch first: interactive elements are **48 px** tall by default (`h-12`). With a precise pointer they may compact via `pointer-fine:` (e.g. `h-12 pointer-fine:h-10`). **NEVER** shrink targets based on screen width alone — iPads are wide *and* touch.
- Already-applied defaults: `Button` default/lg = 48 px (default compacts to 40 px with a mouse); `icon` = 48 px; `Input` = 48 px (44 px with a mouse). Small `xs`/`sm` button sizes are for dense desktop admin UIs only.
- Hover styles are progressive enhancement (Tailwind v4 applies `hover:` only on hover-capable devices); every hover affordance needs a non-hover equivalent (selected/pressed state, focus).
- Notched devices: `viewport-fit=cover` is set; anything fixed to the bottom uses `pb-safe`; anything fixed to the top accounts for `env(safe-area-inset-top)`.
- Inputs **MUST** set the right `type`/`inputMode`/`autoComplete` so the correct mobile keyboard and autofill appear (`tel`, `numeric`, `email`, `bday-day`, `name`…).

### 3.4 Breakpoint QA matrix (minimum)
320 × 640, 390 × 844, 430 × 932 (landscape too), 768 × 1024, 820 × 1180, 1024 × 768, 1280 × 800, 1536 × 864.
Check: no overflow, readable line lengths, primary action reachable, nothing hidden behind sticky bars, focus ring visible.

---

## 4. Components & patterns

### 4.1 General
- Build from `components/ui/*` and existing app components; extend with `cva` variants rather than one-off class soup.
- Every interactive custom control **MUST** have default, hover, focus-visible, active/selected, disabled and (for async) loading states.
- Focus ring: `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring` (or shadcn's `ring-3 ring-ring/50`). For visually-hidden native inputs, put it on the label: `has-focus-visible:outline-2 …`.
- Prefer **native elements** styled up (radio/checkbox inside a `<label>` with the input `sr-only`) over custom ARIA widgets — free keyboard and screen-reader support. Examples: `date-strip.tsx`, visit type in `step-time.tsx`, "who is this for" in `step-details.tsx`.
- Skeletons (`animate-pulse bg-muted`) must match the final layout's size to avoid layout shift.
- Empty states: icon + one-line explanation + one helpful action (e.g. "Show next available day").
- **Confirmations**: use `<ConfirmDialog>` (`components/confirm-dialog.tsx`) for every destructive or hard-to-undo action. Buttons are named by outcome ("Cancel appointment" / "Keep appointment"); failures show inline in the dialog so the user can retry.
- **Dialogs** (`components/ui/dialog.tsx`, `alert-dialog.tsx`) are bottom sheets below `sm` and centred modals above — don't override that per screen.
- **Toasts** (`toast.*` from `sonner`; host in `app/layout.tsx`): short results of an action ("Appointment rescheduled"), optionally with Undo. **NEVER** for validation errors or anything the user must act on — use inline errors or an `<Alert>`.
- **Inline alerts** (`components/ui/alert.tsx`): `info` / `success` / `warning` / `error` variants, always with an icon and a title. Add `role="status"` when one appears after an action; `role="alert"` only for blocking problems.

### 4.2 Doctor card
Avatar 64 px (`rounded-xl`) with availability dot (+ `sr-only` text) → name + credentials (H3 style) → specialty • years → trust signals (rating `★ 4.9 (128)` in `tabular`, languages, location). In listings, add a quick-book strip with the next 3 slots.

### 4.3 Date & time-slot picker
- Group slots into Morning / Afternoon / Evening with icon + range + "N open" count.
- Slot button: ≥ 48 px high, ≥ 104 px wide, `tabular`, `text-sm font-medium`.
  - Default: `bg-card border-border-strong`. Hover: `bg-accent border-brand text-accent-foreground`.
  - Selected: `bg-primary text-primary-foreground border-2` + check icon + `aria-pressed="true"`.
  - Unavailable: `bg-status-booked-bg text-status-booked-fg line-through cursor-not-allowed aria-disabled="true"` + `sr-only` ", unavailable". Keep it focusable; ignore activation.
- Never show past times as available. Use `useNow()` for anything time-dependent.

### 4.4 Booking flow (progressive disclosure)
- Exactly 3 steps: **Time** → **Details** → **Review & confirm**, then a success screen. Never one long form.
- Visible stepper with current step (`aria-current="step"`), back button (≥ 48 px, `aria-label`), persistent summary (sidebar on `lg`, bottom bar below).
- On step change: scroll to top and move focus to the step `h1` (`tabIndex={-1}`).
- Preserve entered data when moving back and forth (state lives in the flow, not the step).
- Success screen: confirmation icon, booking reference in `font-mono`, Add to Calendar (Google link + `.ics` for Apple/Outlook via `lib/calendar-links.ts`), reminder opt-ins (SMS/WhatsApp).

### 4.5 Admin & doctor views (desktop-first density, still responsive)
- Schedule rows: 40 px per 15 min (compact) with a 56 px "comfortable" toggle.
- Quick-action popover on appointment click (name, phone, status select, balance) — becomes a bottom sheet on touch devices.
- Dense UIs may use `xs`/`sm` sizes **only** under `pointer-fine`; touch devices still get 48 px targets.
- Below `md`, schedules switch to an agenda/list view per doctor/day rather than a squeezed grid.

---

## 5. Forms

- Every field has a visible `<Label>` (no placeholder-only labels). Placeholders show format only (`DD`, `MM`, `YYYY`).
- Ask only what's essential. Mark optional fields "(optional)" rather than marking required ones with `*`.
- Date of birth: three numeric inputs ordered by locale (`DATE_FIELD_ORDER` from `lib/format.ts`), auto-advance when full. **NEVER** a multi-decade calendar scroller.
- Phone: `type="tel" inputMode="tel" autoComplete="tel"`, plus a hint saying why we need it.
- Choices with ≤ 5 options: radio cards / chips, not selects.
- Validate on submit (and on blur after first submit); **don't** shout errors while the user is still typing.
- Errors: inline under the field, rose-tinted (`bg-status-canc-bg text-status-canc-fg`), alert icon, specific fix-it copy, `aria-invalid` on the field, `aria-describedby` → the message, message container `aria-live="polite"`. On submit with errors, focus the first invalid field.
- Primary submit can live outside the form (sticky bar) via `form="<form-id>"` + `type="submit"`.
- Disable the submit only when the requirement is obvious (e.g. no slot picked); otherwise let users submit and show errors.

---

## 6. Accessibility

- Semantic landmarks: `header`, `main`, `nav`, `aside`; one `h1` per view; no skipped heading levels.
- Lists of things are `ul/ol`. Only use `dl` with `dt/dd` as direct children (no wrapper elements).
- Icons that convey meaning get text (visible or `sr-only`); decorative icons get `aria-hidden`.
- Keyboard: everything reachable by Tab; radio groups and grids navigable by arrow keys; Escape closes overlays; focus returns to the trigger.
- Calendars implemented as custom grids **MUST** use `role="grid"`, arrow-key navigation and `aria-selected`.
- Announce async changes (summary updates, toasts) with polite live regions; never steal focus except on step/page changes.
- Don't disable zoom. Layout must survive 200 % text zoom and 400 % page zoom (reflow at 320 CSS px).
- Contrast: check every new color pair; borders of interactive controls ≥ 3:1 against their background.

---

## 7. Motion

- **Motion (`motion/react`) for product UI**: step transitions (`AnimatePresence mode="wait"`, 150–250 ms, ≤ 16 px travel, ease-out), shared-element highlights (`layoutId`, e.g. selected slot), success check scale-in.
- **GSAP only for marketing/landing pages** (ScrollTrigger, hero sequences, counters). **NEVER** in booking, forms, admin or clinical screens.
- Wrap app trees in `<MotionConfig reducedMotion="user">`. GSAP code uses `gsap.matchMedia()` with `(prefers-reduced-motion: no-preference)`. The global CSS already neutralises CSS animations under reduced motion.
- No bouncy springs (`bounce` ≤ 0.25, used only for celebratory moments), no parallax or auto-playing loops in clinical flows, nothing that flashes > 3 times/second.
- Animate only `transform` and `opacity`. Don't animate layout properties on large lists.
- GSAP/Motion only run in client components (`"use client"`).

---

## 8. Content & tone

- Plain, calm, reassuring language; no unexplained medical jargon or abbreviations. Address the patient as "you".
- Buttons are verbs that say what happens: "Continue", "Review booking", "Confirm appointment" — never "Submit" or "OK".
- Error messages say what went wrong and how to fix it, without blame ("Enter a real date of birth, e.g. 04 / 09 / 1986.").
- Never say "Error!" or use red alarm styling for routine validation or unavailable slots.
- Always offer a path for urgent needs where symptoms are discussed (e.g. "Emergency? Call [local number]"). Never present symptom guidance as a diagnosis.
- Dates/times/currency go through `lib/format.ts` — **NEVER** hand-format or hardcode `AM/PM`, `MM/DD`, or `$`.
- Use sentence case for headings and buttons.
- No em dashes (`—`) in any text people see: tab titles (`Page name - MediLink`), copy, error messages or empty table cells (`-`). Use a plain hyphen or rewrite the sentence.

---

## 9. Privacy & trust (health data)

- Show the minimum personal/health information needed on any screen; mask phone numbers and MRNs in lists (e.g. `•••• 4567`) and reveal on intent.
- Never put PII/PHI in URLs, page titles, analytics events or `console` logs.
- Don't autofill personal fields when booking for someone else (`autoComplete="off"` for dependants).
- Confirm destructive actions (cancel appointment) with a clear, reversible-where-possible flow.

---

## 10. Performance (it affects UX on low-end phones)

- Fonts only via `next/font`. Images via `next/image` with explicit sizes.
- Keep client components leaf-level; pages and static content stay Server Components.
- No layout shift: reserve space for async content with same-size skeletons.
- Lazy-load heavy, below-the-fold or marketing-only code (GSAP plugins, maps).

---

## 11. Dark mode

- Every token has a `.dark` value; components never hardcode light-only colors.
- Re-check contrast in dark mode for any new token pair.

---

## 12. Next.js 16 / hydration rules that affect UI

- **Cache Components is on.** Never read `Date.now()`/`new Date()`/`Math.random()` during render of anything that prerenders. For the current time in client UI use `useNow()` (returns `null` on server → render a skeleton). In Server Components use `await io()` from `next/cache` inside `<Suspense>`.
- Locale formatting uses the fixed `LOCALE` in `lib/format.ts` so server and client output match.
- Random values (e.g. booking references) are generated in event handlers, not during render.
- `<html>` has `suppressHydrationWarning` (browser extensions and future theme switching mutate it). The only other exception: the fixed-string theme and sidebar scripts in the root `<head>`, which some extensions rewrite (e.g. into a `blob:` src). Don't add it anywhere else to hide real bugs.

---

## 13. Definition of done for UI work

- [ ] Uses tokens/components; no raw colors, no emoji icons, no new one-off patterns without reason.
- [ ] Verified at 320, 390, 820, 1280 px (and phone landscape if the screen has a sticky bar).
- [ ] No horizontal scroll; nothing hidden behind sticky/fixed elements; safe areas respected.
- [ ] Touch targets ≥ 48 px on touch; inputs ≥ 16 px; correct mobile keyboards.
- [ ] Keyboard-only walkthrough works; focus visible; screen-reader names make sense.
- [ ] Contrast checked for new color pairs (light and dark).
- [ ] Numbers use `tabular`; dates/times/money via `lib/format.ts`.
- [ ] Reduced-motion respected; animations ≤ 250 ms in app flows.
- [ ] `npm run build` and `npx eslint` pass with no new warnings.
