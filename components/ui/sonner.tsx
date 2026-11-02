"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheck, CircleX, Info, TriangleAlert } from "lucide-react"
import { Loader } from "@/components/ui/loader"

// Toast host (shadcn/ui sonner, adapted). Mounted once in app/layout.tsx; call
// `toast.success("…")` from "sonner" anywhere in client code.
//
// • Colours come from the status tokens, so light/dark follow the `.dark` class (no next-themes).
// • Every type has its own icon + text — never colour alone.
// • Top-centre so toasts never sit behind the fixed booking bar or the phone home indicator.
// • Sonner announces toasts in a polite live region and pauses timers on hover/focus.

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      position="top-center"
      richColors
      closeButton
      duration={5000}
      gap={8}
      offset={{ top: "calc(env(safe-area-inset-top) + 1rem)" }}
      mobileOffset={{ top: "calc(env(safe-area-inset-top) + 0.75rem)", left: "1rem", right: "1rem" }}
      className="toaster group"
      icons={{
        success: <CircleCheck className="size-5" aria-hidden />,
        info: <Info className="size-5" aria-hidden />,
        warning: <TriangleAlert className="size-5" aria-hidden />,
        error: <CircleX className="size-5" aria-hidden />,
        loading: <Loader size="sm" label="Working" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border-strong)",
          "--success-bg": "var(--status-avail-bg)",
          "--success-text": "var(--status-avail-fg)",
          "--success-border": "var(--status-avail-border)",
          "--info-bg": "var(--status-conf-bg)",
          "--info-text": "var(--status-conf-fg)",
          "--info-border": "var(--status-conf-border)",
          "--warning-bg": "var(--status-pend-bg)",
          "--warning-text": "var(--status-pend-fg)",
          "--warning-border": "var(--status-pend-border)",
          "--error-bg": "var(--status-canc-bg)",
          "--error-text": "var(--status-canc-fg)",
          "--error-border": "var(--status-canc-border)",
          "--border-radius": "var(--radius-xl)",
          "--width": "min(24rem, calc(100vw - 2rem))",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast font-sans text-base shadow-lg gap-3",
          title: "font-semibold",
          description: "text-sm opacity-90",
          actionButton: "!h-10 !rounded-lg !px-3 !text-sm !font-medium",
          cancelButton: "!h-10 !rounded-lg !px-3 !text-sm !font-medium",
          // Sonner's close button is ~20 px; an invisible hit area brings it to ~48 px for touch.
          closeButton: "!size-7 after:absolute after:-inset-2.5 after:content-['']",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
