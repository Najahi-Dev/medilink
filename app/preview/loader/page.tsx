import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { Loader, PageLoader } from "@/components/ui/loader";
import { SiteHeader } from "@/components/site-header";

// Internal preview of components/ui/loader.tsx; not linked from the app.
export const metadata: Metadata = {
  title: "Loader preview — MediLink",
  robots: { index: false, follow: false },
};

const SIZES = [
  { size: "sm", note: "24 px · buttons, inline text" },
  { size: "md", note: "45 px · cards, sections" },
  { size: "lg", note: "64 px · full page" },
] as const;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="text-[1.375rem] font-semibold tracking-[-0.015em]">{title}</h2>
      {children}
    </section>
  );
}

export default function LoaderPreview() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-10 px-4 py-10 sm:px-6 lg:px-8">
        <header className="space-y-2">
          <h1 className="text-2xl leading-tight font-bold tracking-[-0.02em] sm:text-[1.75rem]">
            Loader preview
          </h1>
          <p className="max-w-[60ch] text-muted-foreground">
            Every variant of <code className="font-mono text-sm">components/ui/loader.tsx</code>. Turn on
            “reduce motion” in your OS settings to see the paused frame.
          </p>
        </header>

        <Section title="Sizes">
          <ul className="grid gap-4 sm:grid-cols-3">
            {SIZES.map(({ size, note }) => (
              <li
                key={size}
                className="flex min-h-40 flex-col items-center justify-center gap-4 rounded-xl border bg-card p-6"
              >
                <Loader size={size} label={`Loading, ${size} example`} />
                <p className="text-center text-sm text-muted-foreground">
                  <span className="font-mono">size=&quot;{size}&quot;</span>
                  <br />
                  {note}
                </p>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="In buttons">
          <div className="flex flex-wrap gap-2">
            <Button size="lg" disabled aria-busy className="disabled:opacity-100">
              <Loader size="sm" label="Saving" className="text-primary-foreground" />
              Saving…
            </Button>
            <Button variant="cta" size="lg" disabled aria-busy className="disabled:opacity-100">
              <Loader size="sm" label="Confirming appointment" className="text-cta-foreground" />
              Confirming…
            </Button>
            <Button variant="outline" size="lg" disabled aria-busy className="disabled:opacity-100">
              <Loader size="sm" label="Loading more times" />
              Loading more times
            </Button>
          </div>
        </Section>

        <Section title="Inside a card">
          <div className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-xl border bg-card p-6">
            <Loader label="Loading available times" />
            <p className="text-sm text-muted-foreground">Finding open times…</p>
          </div>
        </Section>

        <Section title="Page loader">
          <div className="overflow-hidden rounded-2xl border bg-background">
            <PageLoader label="Loading your appointments" className="min-h-80" />
          </div>
        </Section>

        <Section title="Dark mode">
          <div className="dark grid gap-4 rounded-2xl border bg-background p-6 text-foreground sm:grid-cols-2">
            <div className="flex min-h-40 items-center justify-center rounded-xl border bg-card">
              <Loader label="Loading, dark example" />
            </div>
            <div className="flex min-h-40 items-center justify-center rounded-xl border bg-card">
              <Button size="lg" disabled aria-busy className="disabled:opacity-100">
                <Loader size="sm" label="Saving" className="text-primary-foreground" />
                Saving…
              </Button>
            </div>
          </div>
        </Section>
      </main>
    </>
  );
}
