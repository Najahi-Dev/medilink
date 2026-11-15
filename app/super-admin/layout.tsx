import { AppShell } from "@/components/app-shell/app-shell";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <AppShell role="super_admin">{children}</AppShell>;
}
