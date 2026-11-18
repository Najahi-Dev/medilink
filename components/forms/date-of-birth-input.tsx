"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DATE_FIELD_ORDER } from "@/lib/format";
import { cn } from "cn";

// Date of birth as three numeric boxes in the locale's order, auto-advancing (UI rules §5:
// never a multi-decade calendar scroller).

export type DateParts = { day: string; month: string; year: string };
export const EMPTY_DATE: DateParts = { day: "", month: "", year: "" };

const FIELDS = {
  day: { label: "Day", placeholder: "DD", maxLength: 2, autoComplete: "bday-day", width: "w-[4.5rem]" },
  month: { label: "Month", placeholder: "MM", maxLength: 2, autoComplete: "bday-month", width: "w-[4.5rem]" },
  year: { label: "Year", placeholder: "YYYY", maxLength: 4, autoComplete: "bday-year", width: "w-24" },
} as const;

/** "YYYY-MM-DD" for a real, past date; otherwise null. */
export function toIsoDate({ day, month, year }: DateParts): string | null {
  const [d, m, y] = [Number(day), Number(month), Number(year)];
  if (year.length !== 4 || !d || !m || !y || y < 1900) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  const real = date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  if (!real || date.getTime() > Date.now()) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Parts from an ISO date string (ignores the time part). */
export function fromIsoDate(iso: string | null | undefined): DateParts {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? "");
  return match ? { year: match[1], month: match[2], day: match[3] } : EMPTY_DATE;
}

export function DateOfBirthInput({
  idPrefix,
  legend = "Date of birth",
  value,
  onChange,
  errorId,
  invalid,
  disabled,
  autoCompleteOff,
}: {
  idPrefix: string;
  legend?: string;
  value: DateParts;
  onChange: (value: DateParts) => void;
  errorId?: string;
  invalid?: boolean;
  disabled?: boolean;
  /** For someone else's details (reception), don't offer the user's own autofill. */
  autoCompleteOff?: boolean;
}) {
  return (
    <fieldset aria-describedby={invalid ? errorId : undefined}>
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex gap-2">
        {DATE_FIELD_ORDER.map((part, index) => {
          const field = FIELDS[part];
          return (
            <div key={part} className={cn("space-y-1", field.width)}>
              <Label htmlFor={`${idPrefix}-${part}`} className="text-xs text-muted-foreground">
                {field.label}
              </Label>
              <Input
                id={`${idPrefix}-${part}`}
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete={autoCompleteOff ? "off" : field.autoComplete}
                placeholder={field.placeholder}
                maxLength={field.maxLength}
                disabled={disabled}
                value={value[part]}
                aria-invalid={invalid || undefined}
                className="tabular text-center"
                onChange={(e) => {
                  const digits = e.currentTarget.value.replace(/\D/g, "").slice(0, field.maxLength);
                  onChange({ ...value, [part]: digits });
                  const nextPart = DATE_FIELD_ORDER[index + 1];
                  if (digits.length === field.maxLength && nextPart) document.getElementById(`${idPrefix}-${nextPart}`)?.focus();
                }}
              />
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}

/** id of the first box, for focusing on validation errors. */
export const dateOfBirthFirstId = (idPrefix: string) => `${idPrefix}-${DATE_FIELD_ORDER[0]}`;
