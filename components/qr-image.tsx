import { cn } from "cn";

// An appointment QR drawn by the backend (scanService) as SVG with its modules in currentColor.
// Always dark on a light tile (qr tokens), in both themes, so phones and desk scanners can read it.
// The SVG is generated server-side from our own URL, never from user input.
export function QrImage({ svg, label, className }: { svg: string; label: string; className?: string }) {
  return (
    <div
      role="img"
      aria-label={label}
      className={cn("aspect-square rounded-xl bg-qr-bg p-3 text-qr-fg [&>svg]:block [&>svg]:size-full print:p-0", className)}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
