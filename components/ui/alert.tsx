import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

// Inline banner (shadcn/ui alert, adapted). Colour comes from the status tokens and is always
// paired with an icon + title text. It has no live-region role by default: pass
// role="status" (polite) for messages that appear after an action, and role="alert" only
// for something that blocks the user right now.

const alertVariants = cva(
  "group/alert relative grid w-full gap-0.5 rounded-xl border p-4 text-left text-sm has-data-[slot=alert-action]:pr-14 has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:gap-x-3 *:[svg]:row-span-2 *:[svg]:translate-y-0.5 *:[svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default: "border-border bg-card text-card-foreground *:[svg]:text-brand",
        info: "border-status-conf-border bg-status-conf-bg text-status-conf-fg",
        success: "border-status-avail-border bg-status-avail-bg text-status-avail-fg",
        warning: "border-dashed border-status-pend-border bg-status-pend-bg text-status-pend-fg",
        error: "border-status-canc-border bg-status-canc-bg text-status-canc-fg",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Alert({ className, variant, ...props }: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return <div data-slot="alert" data-variant={variant ?? "default"} className={cn(alertVariants({ variant }), className)} {...props} />
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-title"
      className={cn(
        "text-base font-semibold group-has-[>svg]/alert:col-start-2 [&_a]:underline [&_a]:underline-offset-3",
        className
      )}
      {...props}
    />
  )
}

function AlertDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn(
        // Inherits the variant colour (all status fg tokens pass AA on their bg);
        // the default variant uses muted text.
        "text-sm text-pretty group-data-[variant=default]/alert:text-muted-foreground group-has-[>svg]/alert:col-start-2 [&_a]:underline [&_a]:underline-offset-3 [&_p:not(:last-child)]:mb-3",
        className
      )}
      {...props}
    />
  )
}

/** Top-right slot, e.g. a 48 px dismiss button. */
function AlertAction({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="alert-action" className={cn("absolute top-1 right-1", className)} {...props} />
}

export { Alert, AlertTitle, AlertDescription, AlertAction, alertVariants }
