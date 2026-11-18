"use client";

import { Combobox } from "@base-ui/react/combobox";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { cn } from "cn";

// Select with a search box inside the dropdown (like select2), built on Base UI Combobox:
// type to filter, arrow keys to move, Enter to choose, Escape to close; screen readers get a
// proper combobox. Use it for long or growing lists (cities, clinics, doctors); keep radio cards
// for 5 or fewer fixed choices (UI rules §5).

export type SelectOption = { value: string; label: string };

export function SearchableSelect({
  id,
  label,
  options,
  value,
  onChange,
  allLabel,
  placeholder = "Select…",
  searchPlaceholder = "Search…",
  emptyText = "No matches",
  disabled,
  className,
  invalid,
  errorId,
}: {
  id: string;
  label: string;
  options: SelectOption[];
  /** Selected option value; "" means nothing / "All". */
  value: string;
  onChange: (value: string) => void;
  /** Adds a first option that clears the choice (e.g. "All cities"). */
  allLabel?: string;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  className?: string;
  /** Shows the error style and points screen readers at the error message. */
  invalid?: boolean;
  errorId?: string;
}) {
  const items: SelectOption[] = allLabel ? [{ value: "", label: allLabel }, ...options] : options;
  const selected = items.find((item) => item.value === value) ?? null;

  return (
    <Combobox.Root
      items={items}
      value={selected}
      onValueChange={(item) => onChange((item as SelectOption | null)?.value ?? "")}
      isItemEqualToValue={(item, current) => item?.value === current?.value}
      disabled={disabled}
      autoHighlight
    >
      <div className={cn("min-w-0 space-y-1.5", className)}>
        <Combobox.Label className="block text-sm leading-none font-medium select-none">{label}</Combobox.Label>
        <Combobox.Trigger
          id={id}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid && errorId ? errorId : undefined}
          className={cn(
            "flex h-12 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-input bg-card px-3.5 text-left text-base outline-none pointer-fine:h-11",
            "hover:border-border-strong focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
            "data-popup-open:border-ring disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30",
          )}
        >
          <span className={cn("min-w-0 truncate", !selected && "text-muted-foreground")}>
            <Combobox.Value placeholder={placeholder} />
          </span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </Combobox.Trigger>
      </div>

      <Combobox.Portal>
        <Combobox.Positioner align="start" sideOffset={6} className="z-50 outline-none">
          <Combobox.Popup
            className={cn(
              "flex max-h-[min(var(--available-height),24rem)] w-(--anchor-width) min-w-56 flex-col overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-lg outline-none",
              "origin-(--transform-origin) transition-[opacity,scale] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0",
            )}
          >
            <div className="relative shrink-0 border-b p-1.5">
              <Search className="pointer-events-none absolute top-1/2 left-4.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Combobox.Input
                placeholder={searchPlaceholder}
                aria-label={`Search ${label.toLowerCase()}`}
                className="h-11 w-full rounded-lg bg-surface-subtle pr-3 pl-10 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50 pointer-fine:h-10"
              />
            </div>
            <Combobox.Empty className="px-4 py-6 text-center text-sm text-muted-foreground empty:hidden">{emptyText}</Combobox.Empty>
            <Combobox.List className="min-h-0 flex-1 overflow-y-auto p-1.5 outline-none empty:p-0">
              {(item: SelectOption) => (
                <Combobox.Item
                  key={item.value || "__all"}
                  value={item}
                  className={cn(
                    "flex min-h-12 cursor-pointer items-center gap-2 rounded-lg px-3 text-base outline-none select-none pointer-fine:min-h-10 pointer-fine:text-sm",
                    "data-highlighted:bg-muted data-selected:font-semibold",
                    !item.value && "text-muted-foreground",
                  )}
                >
                  <span className="flex size-4 shrink-0 items-center justify-center">
                    <Combobox.ItemIndicator>
                      <Check className="size-4 text-primary" aria-hidden />
                    </Combobox.ItemIndicator>
                  </span>
                  <span className="min-w-0 truncate">{item.label}</span>
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
