import { cn } from "cn";

// MediLink "Care Relay" logo (source: MediLink_logo/01-svg). Inline SVG so it follows the theme:
// the symbol uses the `logo-mark` token (#0369A1 light, #72C9F5 dark) and the wordmark `logo-text`
// (#102A3A light, white dark). Paths are copied unchanged from the package; only the outer padding
// was trimmed so the artwork sits flush with the page gutters.

const SYMBOL = [
  "M0 78V25C0 10.5 10.7 0 25 0C31.5 0 37 2.3 42 6.7L68 29.5L55.8 43.7Q52.5 47.5 48.7 44.2L24 23V78Q24 84 18 84H6Q0 84 0 78Z",
  "M32 82V74Q32 65 41 62L52 58.5Q59 56.1 64 50.4L78 34.3Q80.7 31.2 77.5 28.4L64 16.6L74 7.3C79.2 2.4 85.6 0 92 0C104.3 0 112 9.9 112 23.6V78Q112 84 106 84H94Q88 84 88 78V50L77 64C66.5 77.3 55.5 84 41 84H34Q32 84 32 82Z",
];

const WORDMARK: [number, string][] = [
  [0, "M0 40V1H6.5L18.7 19.2L30.9 1H37.4V40H31V12.2L20.1 28H17.3L6.4 12.2V40Z"],
  [43, "M14.4 10.4C23.2 10.4 28 16.7 28 25.4V27.5H6.5C7.1 32.7 10.6 35.3 15.2 35.3Q20.2 35.3 23 31.7L27 35C24.1 38.9 20.2 40.7 15.1 40.7C6.4 40.7 0 34.8 0 25.6C0 17 6 10.4 14.4 10.4ZM6.5 23H21.9C21.5 18.5 18.6 15.7 14.4 15.7C10.1 15.7 7.3 18.6 6.5 23Z"],
  [75, "M13.6 10.4Q19.5 10.4 22.8 14.8V1H29.1V40H22.8V36.2Q19.5 40.7 13.6 40.7C5.8 40.7 0 34.3 0 25.5C0 16.7 5.8 10.4 13.6 10.4ZM14.8 16.1C9.9 16.1 6.4 19.9 6.4 25.5C6.4 31.2 9.9 35 14.8 35C19.7 35 23 31.2 23 25.5C23 19.9 19.7 16.1 14.8 16.1Z"],
  [110, "M0.7 11.1H7V40H0.7ZM3.8 0.5C6 0.5 7.7 2.1 7.7 4.2C7.7 6.3 6 7.9 3.8 7.9C1.6 7.9 0 6.3 0 4.2C0 2.1 1.6 0.5 3.8 0.5Z"],
  [124, "M0 1H6.5V34H25.7V40H0Z"],
  [154, "M0.7 11.1H7V40H0.7ZM3.8 0.5C6 0.5 7.7 2.1 7.7 4.2C7.7 6.3 6 7.9 3.8 7.9C1.6 7.9 0 6.3 0 4.2C0 2.1 1.6 0.5 3.8 0.5Z"],
  [168, "M0 11.1H6.3V15.4Q9.5 10.4 15.6 10.4C22.7 10.4 26.7 15 26.7 22.5V40H20.4V23.7C20.4 18.9 18.2 16.1 14.1 16.1C9.7 16.1 6.3 19.4 6.3 24.1V40H0Z"],
  [201, "M0 1H6.3V23.2L18.1 11.1H26L14.3 23.2L26.5 40H18.9L9.9 27.6L6.3 31.3V40H0Z"],
];

/** The "M" relay symbol on its own (navigation icon, compact spots). Decorative by default. */
export function LogoMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 112 84"
      className={cn("h-6 w-auto shrink-0 fill-logo-mark", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {SYMBOL.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

/** Symbol + wordmark (website header, sidebar). Height sets the size; width follows. */
export function Logo({ className, title = "MediLink" }: { className?: string; title?: string | null }) {
  return (
    <svg
      viewBox="0 0 331 57"
      className={cn("h-7 w-auto shrink-0", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title ?? undefined}
    >
      <g transform="scale(0.67)" className="fill-logo-mark">
        {SYMBOL.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g transform="translate(94 6.8) scale(1.04)" className="fill-logo-text" fillRule="evenodd">
        {WORDMARK.map(([x, d]) => (
          <path key={x} transform={`translate(${x} 0)`} d={d} />
        ))}
      </g>
    </svg>
  );
}
