"use client";

import { useEffect, useState } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn } from "cn";
import { isSidebarCollapsed, setSidebarCollapsed } from "@/lib/sidebar";

/** Icon-only button that collapses the desktop sidebar to icons or expands it (also Ctrl/Cmd + B). */
export function SidebarToggle({ className }: { className?: string }) {
  // null until mounted: the server can't know the saved choice (the head script already applied it).
  const [collapsed, setCollapsed] = useState<boolean | null>(null);

  useEffect(() => {
    const sync = setTimeout(() => setCollapsed(isSidebarCollapsed()), 0);
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "b") return;
      if ((e.target as HTMLElement | null)?.closest("input, textarea, select, [contenteditable=true]")) return;
      e.preventDefault();
      const next = !isSidebarCollapsed();
      setSidebarCollapsed(next);
      setCollapsed(next);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(sync);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const toggle = () => {
    const next = !isSidebarCollapsed();
    setSidebarCollapsed(next);
    setCollapsed(next);
  };
  const label = collapsed ? "Expand sidebar" : "Collapse sidebar";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      aria-keyshortcuts="Control+B"
      title={`${label} (Ctrl+B)`}
      className={cn(
        "flex size-12 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors pointer-fine:size-10",
        "hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className,
      )}
    >
      {/* The icon follows the <html> attribute, so it's right before hydration too. */}
      <PanelLeftClose data-rail-hide className="size-5" aria-hidden />
      <PanelLeftOpen data-rail-show className="size-5" aria-hidden />
    </button>
  );
}
