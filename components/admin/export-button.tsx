import { Download } from "lucide-react";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";

/**
 * Download a CSV export from the backend through the /api/v1 pass-through (which adds the user's
 * token). `path` is the backend path, e.g. "audit-logs/export"; `query` keeps the current filters.
 */
export function ExportButton({
  path,
  query = "",
  label = "Export CSV",
  className,
}: {
  path: string;
  query?: string;
  label?: string;
  className?: string;
}) {
  return (
    <a href={`/api/v1/${path}${query}`} download className={cn(buttonVariants({ variant: "outline" }), className)}>
      <Download aria-hidden />
      {label}
    </a>
  );
}
