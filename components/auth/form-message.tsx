import { CircleAlert, CircleCheck } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

/**
 * Message area for a whole form (wrong password, expired code, success notes). Always rendered
 * so screen readers announce changes through the polite live region.
 */
export function FormMessage({
  id,
  error,
  success,
}: {
  id: string;
  error?: string | null;
  success?: string | null;
}) {
  return (
    <div aria-live="polite">
      {error ? (
        <Alert variant="error" id={id}>
          <CircleAlert aria-hidden />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : success ? (
        <Alert variant="success" id={id}>
          <CircleCheck aria-hidden />
          <AlertDescription>{success}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}
