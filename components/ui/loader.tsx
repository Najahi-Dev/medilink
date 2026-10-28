import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

// Helix loader. Styles and keyframes live in app/globals.css (.loader*).
// Colour follows currentColor, so tint it with a text-* token.
const loaderVariants = cva("loader", {
  variants: {
    size: {
      sm: "[--loader-size:1.5rem]",
      md: "[--loader-size:2.8125rem]",
      lg: "[--loader-size:4rem]",
    },
  },
  defaultVariants: { size: "md" },
});

type LoaderProps = VariantProps<typeof loaderVariants> & {
  /** Screen-reader text; describe what is loading when you can ("Loading available times"). */
  label?: string;
  className?: string;
};

function LoaderMark({ size, className }: Pick<LoaderProps, "size" | "className">) {
  return (
    <span aria-hidden className={cn(loaderVariants({ size }), className)}>
      {Array.from({ length: 6 }, (_, i) => (
        <span key={i} className="loader-slice" />
      ))}
    </span>
  );
}

/** Inline loader for buttons, cards and sections. */
function Loader({ size, label = "Loading", className }: LoaderProps) {
  return (
    <span role="status" className={cn("inline-flex text-brand", className)}>
      <LoaderMark size={size} />
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** Centred loader with a visible caption, for whole pages or large panels (e.g. app/loading.tsx). */
function PageLoader({
  label = "Loading",
  className,
  size = "lg",
}: LoaderProps) {
  return (
    <div
      role="status"
      className={cn(
        "flex min-h-[50dvh] flex-1 flex-col items-center justify-center gap-4 px-4 text-center",
        className,
      )}
    >
      <LoaderMark size={size} className="text-brand" />
      <p className="text-sm font-medium text-muted-foreground">{label}…</p>
    </div>
  );
}

export { Loader, PageLoader, loaderVariants };
