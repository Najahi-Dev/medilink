import { Check, Circle } from "lucide-react";
import { cn } from "cn";

// Same policy as the backend (express-validator isStrongPassword, minLength 8).
export const PASSWORD_RULES = [
  { label: "At least 8 characters", test: (p: string) => p.length >= 8 },
  { label: "An uppercase letter", test: (p: string) => /[A-Z]/.test(p) },
  { label: "A lowercase letter", test: (p: string) => /[a-z]/.test(p) },
  { label: "A number", test: (p: string) => /\d/.test(p) },
  { label: "A symbol, e.g. ! @ # $", test: (p: string) => /[^A-Za-z0-9]/.test(p) },
];

export const passwordMeetsRules = (password: string) => PASSWORD_RULES.every((rule) => rule.test(password));

/** Live checklist under a new-password field (guidance, not an error, so it can update while typing). */
export function PasswordRules({ password, id }: { password: string; id: string }) {
  const met = PASSWORD_RULES.filter((rule) => rule.test(password)).length;
  return (
    <div id={id} className="space-y-2">
      <div className="flex gap-1" aria-hidden>
        {PASSWORD_RULES.map((rule, index) => (
          <span key={rule.label} className={cn("h-1.5 flex-1 rounded-full", index < met ? "bg-primary" : "bg-border")} />
        ))}
      </div>
      <p className="sr-only">
        Password meets {met} of {PASSWORD_RULES.length} rules.
      </p>
      <ul className="grid gap-1 text-sm sm:grid-cols-2">
        {PASSWORD_RULES.map((rule) => {
          const ok = rule.test(password);
          return (
            <li key={rule.label} className={cn("flex items-center gap-2", ok ? "text-foreground" : "text-muted-foreground")}>
              {ok ? <Check className="size-4 shrink-0 text-primary" aria-hidden /> : <Circle className="size-4 shrink-0" aria-hidden />}
              <span>
                {rule.label}
                <span className="sr-only">{ok ? " (done)" : " (not yet)"}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
