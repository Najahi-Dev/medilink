import type { Metadata } from "next";
import { WelcomeScreen } from "@/components/brand/welcome-screen";

// Internal preview of the welcome loading screen shown after sign-in; not linked from the app.
export const metadata: Metadata = {
  title: "Welcome screen preview - MediLink",
  robots: { index: false, follow: false },
};

export default function WelcomePreview() {
  return (
    <main className="flex min-h-dvh flex-1 bg-background">
      <WelcomeScreen className="flex-1" title="Opening your dashboard…" />
    </main>
  );
}
