"use client";

import { forwardRef, useState } from "react";
import { CircleCheck } from "lucide-react";
import { FieldError } from "@/components/forms/field-error";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "./password-input";

// "Confirm new password" with its own inline check, live while typing: the error appears as soon
// as a typed character can't match the new password (a typo), or once it's as long as the new
// password but different. A correct-so-far, unfinished entry isn't flagged. After leaving the field
// (or pressing Save) any mismatch shows. A match shows a quiet tick. Submitted as name="confirm".

export const ConfirmPasswordField = forwardRef<HTMLInputElement, { password: string; submitted: boolean; id?: string }>(
  function ConfirmPasswordField({ password, submitted, id = "confirm" }, ref) {
    const [value, setValue] = useState("");
    const [touched, setTouched] = useState(false);

    const errorId = `${id}-error`;
    const okId = `${id}-ok`;
    const mismatch = value.length > 0 && value !== password;
    // While typing: wrong as soon as it stops being the start of the new password, or once it's
    // as long as it (or longer) and still different.
    const wrongSoFar = !password.startsWith(value) || value.length >= password.length;
    const error =
      (touched || submitted || wrongSoFar) && mismatch
        ? "The passwords don't match. Type your new password again exactly."
        : submitted && !value && password
          ? "Type your new password again to confirm it."
          : null;
    const matches = value.length > 0 && value === password;

    return (
      <div className="space-y-2">
        <Label htmlFor={id}>Confirm new password</Label>
        <PasswordInput
          ref={ref}
          id={id}
          name="confirm"
          autoComplete="new-password"
          value={value}
          onChange={(e) => setValue(e.currentTarget.value)}
          onBlur={() => value && setTouched(true)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : matches ? okId : undefined}
        />
        <FieldError id={errorId} message={error} />
        {matches && !error && (
          <p id={okId} className="flex items-center gap-2 text-sm font-medium text-status-conf-fg">
            <CircleCheck className="size-4 shrink-0" aria-hidden />
            Passwords match
          </p>
        )}
      </div>
    );
  },
);
