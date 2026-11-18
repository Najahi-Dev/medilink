import Link from "next/link";
import { Logo } from "@/components/brand/logo";

export function SiteHeader({ children }: { children?: React.ReactNode }) {
  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex h-16 w-full max-w-screen-2xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          aria-label="MediLink home"
          className="-ml-2 flex h-12 items-center rounded-lg px-2 focus-visible:outline-2 focus-visible:outline-ring"
        >
          <Logo title={null} className="h-7 sm:h-8" />
        </Link>
        {children}
      </div>
    </header>
  );
}
