"use client";

import { useImperativeHandle, useRef } from "react";
import { cn } from "cn";

export type OtpInputHandle = { focus: () => void };

/**
 * Six one-digit boxes (screen P2b): auto-advance, Backspace goes back, paste fills all boxes, and
 * the first box offers the SMS one-time-code autofill on phones.
 */
export function OtpInput({
  value,
  onChange,
  length = 6,
  labelledBy,
  describedBy,
  invalid,
  disabled,
  ref,
}: {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  /** id of the visible label for the whole group */
  labelledBy: string;
  describedBy?: string;
  invalid?: boolean;
  disabled?: boolean;
  ref?: React.Ref<OtpInputHandle>;
}) {
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? "");

  useImperativeHandle(ref, () => ({
    focus: () => boxes.current[Math.min(value.length, length - 1)]?.focus(),
  }));

  const setFrom = (index: number, text: string) => {
    const incoming = text.replace(/\D/g, "");
    if (!incoming) return;
    let next: string;
    if (incoming.length === 1) {
      // One digit typed: replace this box only, keep the digits after it.
      const updated = [...digits];
      updated[index] = incoming;
      next = updated.join("");
    } else {
      // Paste or autofill: fill from this box onwards.
      next = value.slice(0, index) + incoming;
    }
    onChange(next.slice(0, length));
    boxes.current[Math.min(index + incoming.length, length - 1)]?.focus();
  };

  return (
    <div role="group" aria-labelledby={labelledBy} aria-describedby={describedBy} className="flex justify-between gap-2">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            boxes.current[index] = el;
          }}
          value={digit}
          disabled={disabled}
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          maxLength={length}
          aria-label={`Digit ${index + 1} of ${length}`}
          aria-invalid={invalid || undefined}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            const text = e.currentTarget.value;
            if (!text) {
              const updated = [...digits];
              updated[index] = "";
              onChange(updated.join(""));
              return;
            }
            // Typing over an existing digit gives two characters: keep the new one.
            setFrom(index, text.length > 1 && digit ? text.replace(digit, "") || digit : text);
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !digit && index > 0) {
              e.preventDefault();
              onChange(value.slice(0, index - 1));
              boxes.current[index - 1]?.focus();
            } else if (e.key === "ArrowLeft" && index > 0) {
              boxes.current[index - 1]?.focus();
            } else if (e.key === "ArrowRight" && index < length - 1) {
              boxes.current[index + 1]?.focus();
            }
          }}
          onPaste={(e) => {
            e.preventDefault();
            setFrom(0, e.clipboardData.getData("text"));
          }}
          className={cn(
            "tabular h-14 w-full min-w-0 rounded-lg border border-border-strong bg-card text-center text-xl font-semibold transition-colors outline-none",
            "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
            "aria-invalid:border-destructive disabled:cursor-not-allowed disabled:opacity-50",
          )}
        />
      ))}
    </div>
  );
}
