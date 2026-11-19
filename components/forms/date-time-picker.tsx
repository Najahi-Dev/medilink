"use client";

import { memo, useEffect, useRef } from "react";
import type { Instance } from "flatpickr/dist/types/instance";
import type { Options } from "flatpickr/dist/types/options";
import "flatpickr/dist/flatpickr.css";
import "./date-time-picker.css";
import { cn } from "cn";

// Date and time pickers built on flatpickr (themed with the app's tokens in date-time-picker.css).
//  - Values stay machine-friendly: "YYYY-MM-DD" for dates, "HH:mm" (24 h) for times, exactly what
//    the old native inputs gave, so callers and the API don't change. The visible field shows a
//    friendly format ("Nov 20, 2026", "9:30 AM").
//  - On phones and tablets flatpickr hands over to the device's own picker, which is the best
//    touch experience; desktops get the calendar popover.
//  - The visible field takes the id, name-less, so <Label htmlFor> and aria-* keep working.
// flatpickr touches `window`, so it's loaded in an effect; the server renders a plain input.

// The same look as components/ui/input.tsx.
const FIELD =
  "h-12 w-full min-w-0 rounded-lg border border-input bg-card px-3.5 py-2 text-base tabular pointer-fine:h-11 transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30";

type Common = {
  id?: string;
  name?: string;
  /** Controlled value ("YYYY-MM-DD" or "HH:mm"); "" for empty. */
  value?: string;
  /** Uncontrolled starting value. */
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
  /** Layout classes (width, flex) for the field; text styles inherit. */
  className?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  "aria-describedby"?: string;
};

type Kind = "date" | "time";

function useFlatpickr(kind: Kind, props: Common & { min?: string; max?: string; stepMinutes?: number }) {
  const input = useRef<HTMLInputElement>(null);
  const fp = useRef<Instance | null>(null);
  const onChange = useRef(props.onValueChange);
  useEffect(() => {
    onChange.current = props.onValueChange;
  });

  // Create once.
  useEffect(() => {
    let alive = true;
    const el = input.current;
    if (!el) return;
    void import("flatpickr").then(({ default: flatpickr }) => {
      if (!alive || !el.isConnected) return;
      const options: Partial<Options> = {
        allowInput: false,
        altInput: true,
        altInputClass: FIELD,
        disableMobile: false,
        monthSelectorType: "static",
        onChange: (_dates, text) => onChange.current?.(text),
        ...(kind === "date"
          ? { dateFormat: "Y-m-d", altFormat: "M j, Y", locale: { firstDayOfWeek: 1 }, minDate: props.min || undefined, maxDate: props.max || undefined }
          : { enableTime: true, noCalendar: true, dateFormat: "H:i", altFormat: "h:i K", time_24hr: false, minuteIncrement: props.stepMinutes ?? 5, minTime: props.min || undefined, maxTime: props.max || undefined }),
      };
      const instance = flatpickr(el, options) as Instance;
      fp.current = instance;
      // The visible field (calendar mode) or the native mobile field gets the id and aria.
      const shown = (instance.altInput ?? instance.mobileInput) as HTMLInputElement | undefined;
      if (shown) {
        if (props.id) {
          el.removeAttribute("id");
          shown.id = props.id;
        }
        for (const attr of ["aria-label", "aria-invalid", "aria-describedby"] as const) {
          const v = props[attr];
          if (v !== undefined) shown.setAttribute(attr, String(v));
        }
        if (props.placeholder) shown.placeholder = props.placeholder;
        shown.disabled = Boolean(props.disabled);
      }
    });
    return () => {
      alive = false;
      fp.current?.destroy();
      fp.current = null;
    };
    // Recreated only when the kind changes; everything else is updated below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  // Keep a controlled value in step.
  useEffect(() => {
    const instance = fp.current;
    if (!instance || props.value === undefined) return;
    if (instance.input.value !== props.value) instance.setDate(props.value || [], false, kind === "date" ? "Y-m-d" : "H:i");
  }, [props.value, kind]);

  // Limits, step, state and aria can change after creation.
  const { min, max, stepMinutes, disabled } = props;
  const ariaLabel = props["aria-label"];
  const ariaInvalid = props["aria-invalid"];
  const ariaDescribedBy = props["aria-describedby"];
  useEffect(() => {
    const instance = fp.current;
    if (!instance) return;
    if (kind === "date") {
      instance.set("minDate", min || undefined);
      instance.set("maxDate", max || undefined);
    } else {
      instance.set("minTime", min || undefined);
      instance.set("maxTime", max || undefined);
      instance.set("minuteIncrement", stepMinutes ?? 5);
    }
    const shown = (instance.altInput ?? instance.mobileInput) as HTMLInputElement | undefined;
    if (shown) {
      shown.disabled = Boolean(disabled);
      const aria = { "aria-label": ariaLabel, "aria-invalid": ariaInvalid, "aria-describedby": ariaDescribedBy };
      for (const [attr, v] of Object.entries(aria)) {
        if (v === undefined || v === false) shown.removeAttribute(attr);
        else shown.setAttribute(attr, String(v));
      }
    }
  }, [kind, min, max, stepMinutes, disabled, ariaLabel, ariaInvalid, ariaDescribedBy]);

  return input;
}

type BaseInputProps = {
  inputRef: React.RefObject<HTMLInputElement | null>;
  id?: string;
  name?: string;
  initial: string;
  placeholder: string;
  disabled?: boolean;
  ariaLabel?: string;
};

/**
 * The input flatpickr takes over. It renders once and never again: on a re-render React would
 * re-apply its attributes (e.g. drop the type="hidden" flatpickr sets), so later changes go
 * through the flatpickr instance instead (see useFlatpickr).
 */
const BaseInput = memo(
  function BaseInput({ inputRef, id, name, initial, placeholder, disabled, ariaLabel }: BaseInputProps) {
    return <input ref={inputRef} id={id} name={name} readOnly defaultValue={initial} disabled={disabled} placeholder={placeholder} aria-label={ariaLabel} className={FIELD} />;
  },
  () => true,
);

function PickerField({ kind, ...props }: Common & { kind: Kind; min?: string; max?: string; stepMinutes?: number }) {
  const ref = useFlatpickr(kind, props);
  // A wrapper flatpickr can add its visible field to without touching React's own children.
  return (
    <span className={cn("block min-w-0", props.className)}>
      <BaseInput
        inputRef={ref}
        id={props.id}
        name={props.name}
        initial={props.value ?? props.defaultValue ?? ""}
        placeholder={props.placeholder ?? (kind === "date" ? "Choose a date" : "Choose a time")}
        disabled={props.disabled}
        ariaLabel={props["aria-label"]}
      />
    </span>
  );
}

/** A date ("YYYY-MM-DD"). `min` / `max` are dates in the same format. */
export function DateField(props: Common & { min?: string; max?: string }) {
  return <PickerField kind="date" {...props} />;
}

/** A time ("HH:mm", 24 h). `stepMinutes` sets the minute steps (default 5); `min` / `max` are "HH:mm". */
export function TimeField(props: Common & { min?: string; max?: string; stepMinutes?: number }) {
  return <PickerField kind="time" {...props} />;
}
