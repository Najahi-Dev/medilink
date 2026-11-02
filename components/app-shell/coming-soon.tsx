"use client";

import { Construction } from "lucide-react";
import { usePathname } from "next/navigation";
import { EmptyState, PageHeader } from "@/components/page-parts";
import type { Role } from "@/lib/types";
import { activeItem } from "./nav-config";

/** Placeholder for screens that are routed and guarded but not built yet. */
export function ComingSoon({ role }: { role: Role }) {
  const item = activeItem(role, usePathname());
  return (
    <div className="space-y-6">
      <PageHeader title={item?.label ?? "Coming soon"} />
      <EmptyState
        icon={Construction}
        title={
          item
            ? `This screen is planned for phase ${item.phase} of the build (see docs/system-workflow.md).`
            : "This page doesn't exist yet."
        }
      />
    </div>
  );
}
