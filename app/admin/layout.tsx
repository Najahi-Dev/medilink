import { AppShell } from "@/components/app-shell/app-shell";

// Entering a role area (e.g. straight after signing in) needs the session before the menu and
// top bar can render, so it may block here. Navigations between this role's pages stay instant:
// each role folder has a loading.tsx skeleton. See Next's "instant" route segment config.
export const instant = false;

export default function Layout({ children }: { children: React.ReactNode }) {
  return <AppShell role="clinic_admin">{children}</AppShell>;
}
