import { Dancing_Script } from "next/font/google";
import { cn } from "cn";
import { LogoMark } from "@/components/brand/logo";

// Welcome loading screen: "Welcome" writes itself in the brand gradient above the app tile and a
// status line. Shown while sign-in opens the dashboard (only for the real navigation time, never
// as an added delay). Keyframes: app/globals.css (.welcome-*). Reduced motion: shows the finished
// word, no movement.

const script = Dancing_Script({ subsets: ["latin"], weight: ["700"], display: "swap" });

export function WelcomeScreen({
  title = "Opening MediLink…",
  description = "Signing you in securely. This only takes a moment.",
  word = "Welcome",
  overlay = false,
  className,
}: {
  title?: string;
  description?: string;
  /** The hand-written word, e.g. "Welcome" or "Welcome back". */
  word?: string;
  /** Cover the whole screen (used on top of the sign-in form while the dashboard loads). */
  overlay?: boolean;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex flex-col items-center justify-center px-4 text-center",
        overlay && "fixed inset-0 z-50 min-h-dvh bg-background pt-[env(safe-area-inset-top)] pb-safe",
        className,
      )}
    >
      <svg viewBox="0 0 360 120" aria-hidden className={cn("welcome-word h-auto w-[min(20rem,80vw)]", script.className)}>
        <defs>
          <linearGradient id="welcome-ink" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--logo-mark)" />
            <stop offset="55%" stopColor="var(--brand)" />
            <stop offset="100%" stopColor="var(--chart-2)" />
          </linearGradient>
        </defs>
        <text x="50%" y="84" textAnchor="middle" fontSize="88" fontWeight="700">
          {word}
        </text>
      </svg>

      <div className="welcome-tile mt-8 flex size-24 items-center justify-center rounded-3xl border bg-card shadow-sm">
        <LogoMark className="h-11" />
      </div>

      <p className="mt-6 font-heading text-2xl leading-tight font-bold tracking-[-0.02em] sm:text-[1.75rem]">{title}</p>
      <p className="mt-2 max-w-[45ch] text-base text-muted-foreground">{description}</p>
    </div>
  );
}
