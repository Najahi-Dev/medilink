"use client";

import { Combobox } from "@base-ui/react/combobox";
import { Check, Search } from "lucide-react";
import { cn } from "cn";
import type { SelectOption } from "./searchable-select";

// Inline searchable list: a search box with a scrollable list underneath, inside the page or
// dialog. Use it in dialogs and side panels, where a floating dropdown would cover the dialog's
// own buttons. Same keyboard support as <SearchableSelect> (Base UI Combobox, `inline` mode).

export function SearchableList({
  id,
  label,
  options,
  value,
  onChange,
  searchPlaceholder = "Search…",
  emptyText = "No matches",
  invalid,
  errorId,
  className,
}: {
  id: string;
  label: string;
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  searchPlaceholder?: string;
  emptyText?: string;
  invalid?: boolean;
  errorId?: string;
  className?: string;
}) {
  const selected = options.find((option) => option.value === value) ?? null;
  return (
    <Combobox.Root
      inline
      open
      items={options}
      value={selected}
      onValueChange={(item) => onChange((item as SelectOption | null)?.value ?? "")}
      isItemEqualToValue={(item, current) => item?.value === current?.value}
      autoHighlight
    >
      <div className={cn("space-y-2", className)}>
        <Combobox.Label className="block text-sm leading-none font-medium select-none">{label}</Combobox.Label>
        <div
          className={cn(
            "overflow-hidden rounded-xl border border-input bg-card",
            invalid && "border-destructive ring-3 ring-destructive/20",
          )}
        >
          <div className="relative border-b p-1.5">
            <Search className="pointer-events-none absolute top-1/2 left-4.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Combobox.Input
              id={id}
              placeholder={searchPlaceholder}
              aria-invalid={invalid || undefined}
              aria-describedby={invalid && errorId ? errorId : undefined}
              className="h-11 w-full rounded-lg bg-surface-subtle pr-3 pl-10 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50 pointer-fine:h-10"
            />
          </div>
          <Combobox.Empty className="px-4 py-6 text-center text-sm text-muted-foreground empty:hidden">{emptyText}</Combobox.Empty>
          <Combobox.List className="max-h-60 overflow-y-auto p-1.5 outline-none empty:p-0">
            {(item: SelectOption) => (
              <Combobox.Item
                key={item.value}
                value={item}
                className={cn(
                  "flex min-h-12 cursor-pointer items-center gap-2 rounded-lg px-3 text-base outline-none select-none pointer-fine:min-h-10 pointer-fine:text-sm",
                  "data-highlighted:bg-muted data-selected:bg-brand-soft data-selected:font-semibold data-selected:text-primary",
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
        </div>
      </div>
    </Combobox.Root>
  );
}
