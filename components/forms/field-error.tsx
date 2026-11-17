import { CircleAlert } from "lucide-react";

/** Inline error under a field (UI rules §5). Keep it mounted so the live region announces changes. */
export function FieldError({ id, message }: { id: string; message?: string | null }) {
  return (
    <div aria-live="polite">
      {message && (
        <p id={id} className="mt-2 flex items-start gap-2 rounded-lg bg-status-canc-bg px-3 py-2 text-sm text-status-canc-fg">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {message}
        </p>
      )}
    </div>
  );
}
