"use client";

import { useEffect, useState } from "react";
import { Menu } from "@base-ui/react/menu";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { cn } from "cn";
import { applyTheme, readThemeChoice, type ThemeChoice } from "@/lib/theme";

// Theme switch for the top bar and the public header: Light, Dark or System (follows the device).
// Base UI Menu with radio items: arrow keys, Escape, and the current choice is announced.

const OPTIONS: { value: ThemeChoice; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

export function ThemeToggle({ className }: { className?: string }) {
  // null until mounted: the server can't know the choice, so the icon renders after hydration.
  const [choice, setChoice] = useState<ThemeChoice | null>(null);

  useEffect(() => {
    const sync = setTimeout(() => setChoice(readThemeChoice()), 0);
    // "System" follows the device when it switches between light and dark.
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (readThemeChoice() === "system") applyTheme("system");
    };
    media.addEventListener("change", onChange);
    return () => {
      clearTimeout(sync);
      media.removeEventListener("change", onChange);
    };
  }, []);

  const choose = (value: ThemeChoice) => {
    applyTheme(value);
    setChoice(value);
  };

  return (
    <Menu.Root>
      <Menu.Trigger
        className={cn(
          "flex size-12 shrink-0 items-center justify-center rounded-lg text-muted-foreground",
          "hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-popup-open:bg-muted data-popup-open:text-foreground",
          className,
        )}
        aria-label={`Theme: ${OPTIONS.find((o) => o.value === choice)?.label ?? "System"}. Change theme`}
      >
        {/* Sun in light mode, moon in dark mode (pure CSS, so it's right before hydration too). */}
        <Sun className="size-5 dark:hidden" aria-hidden />
        <Moon className="hidden size-5 dark:block" aria-hidden />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={8} className="z-50">
          <Menu.Popup
            className={cn(
              "min-w-44 rounded-xl border bg-popover p-1.5 text-popover-foreground shadow-lg outline-none",
              "origin-(--transform-origin) transition-[opacity,scale] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0",
            )}
          >
            <Menu.Group>
              <Menu.GroupLabel className="px-3 pt-1.5 pb-1 text-xs font-semibold tracking-[0.02em] text-muted-foreground">Theme</Menu.GroupLabel>
              <Menu.RadioGroup value={choice ?? "system"} onValueChange={(value) => choose(value as ThemeChoice)}>
                {OPTIONS.map(({ value, label, icon: Icon }) => (
                  <Menu.RadioItem
                    key={value}
                    value={value}
                    closeOnClick
                    className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-base outline-none select-none data-highlighted:bg-muted pointer-fine:min-h-10 pointer-fine:text-sm"
                  >
                    <Icon className="size-5 text-brand" aria-hidden />
                    <span className="flex-1">{label}</span>
                    <Menu.RadioItemIndicator>
                      <Check className="size-4 text-primary" aria-hidden />
                    </Menu.RadioItemIndicator>
                  </Menu.RadioItem>
                ))}
              </Menu.RadioGroup>
            </Menu.Group>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
