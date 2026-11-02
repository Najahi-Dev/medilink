import { ComingSoon } from "@/components/app-shell/coming-soon";

// Every not-yet-built screen in this area: guarded by proxy.ts + AppShell like the rest.
export default function Page() {
  return <ComingSoon role="clinic_admin" />;
}
