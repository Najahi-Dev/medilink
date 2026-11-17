import { PageSkeleton } from "@/components/app-shell/app-shell";

// Loading boundary below this role's layout. On in-app navigation only the page re-renders, so
// this skeleton shows instantly while the page reads the session and its data (Next 16 instant
// navigation: a <Suspense> inside the layout doesn't cover client navigations).
export default function Loading() {
  return <PageSkeleton />;
}
