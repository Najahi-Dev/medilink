"use client";

import { CircleCheck, Mail, MessageSquareText } from "lucide-react";
import { cn } from "cn";

// "Send my code by": SMS or email, as two compact radio cards (native radios, so arrow keys and
// screen readers work). The tick sits in the corner so labels never wrap; the selected card also
// gets a thicker border, so the choice never relies on colour alone.

export type CodeChannel = "sms" | "email";

const OPTIONS: { value: CodeChannel; label: string; hint: string; icon: typeof Mail }[] = [
  { value: "sms", label: "SMS", hint: "To your mobile", icon: MessageSquareText },
  { value: "email", label: "Email", hint: "To your inbox", icon: Mail },
];

export function ChannelPicker({
  name,
  value,
  onChange,
  smsAvailable = true,
  legend = "Send my code by",
}: {
  name: string;
  value: CodeChannel;
  onChange: (value: CodeChannel) => void;
  /** false while SMS is switched off: only email is offered. */
  smsAvailable?: boolean;
  legend?: string;
}) {
  const options = smsAvailable ? OPTIONS : OPTIONS.filter((o) => o.value !== "sms");
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className={cn("grid gap-2", options.length > 1 && "min-[360px]:grid-cols-2")}>
        {options.map(({ value: v, label, hint, icon: Icon }) => {
          const on = value === v;
          return (
            <label
              key={v}
              className={cn(
                "relative flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border bg-card py-2.5 pr-9 pl-2.5 transition-colors",
                "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                on ? "border-2 border-primary bg-brand-soft" : "border-border-strong hover:border-brand hover:bg-accent",
              )}
            >
              <input type="radio" name={name} value={v} checked={on} onChange={() => onChange(v)} className="sr-only" />
              <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", on ? "bg-primary text-primary-foreground" : "bg-brand-soft text-primary-strong")} aria-hidden>
                <Icon className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block leading-tight font-semibold">{label}</span>
                <span className="block text-xs text-muted-foreground">{hint}</span>
              </span>
              {on && <CircleCheck className="absolute top-2 right-2 size-5 text-primary" aria-hidden />}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
