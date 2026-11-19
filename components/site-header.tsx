import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme-toggle";

export function SiteHeader({ children }: { children?: React.ReactNode }) {
  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex h-16 w-full max-w-screen-2xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          aria-label="MediLink home"
          className="-ml-2 flex h-12 min-w-0 shrink items-center rounded-lg px-2 focus-visible:outline-2 focus-visible:outline-ring"
        >
          {/* A little smaller on the narrowest phones so the header actions still fit at 320 px. */}
          <Logo title={null} className="h-[1.375rem] min-[360px]:h-7 sm:h-8" />
        </Link>
        <div className="flex min-w-0 items-center gap-1">
          {children}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
