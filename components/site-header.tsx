import Link from "next/link";
import { HeartPulse } from "lucide-react";

export function SiteHeader({ children }: { children?: React.ReactNode }) {
  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex h-16 w-full max-w-screen-2xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="-ml-2 flex h-12 items-center gap-2 rounded-lg px-2 font-heading text-lg font-bold focus-visible:outline-2 focus-visible:outline-ring"
        >
          <HeartPulse className="size-6 text-primary" aria-hidden />
          MediLink
        </Link>
        {children}
      </div>
    </header>
  );
}
