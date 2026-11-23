import Image from "next/image";
import { cn } from "cn";

// A person's profile photo, or their initials when there is none. Decorative next to their name
// (aria-hidden); the name itself is always shown or announced nearby.

const SIZES = { sm: "size-10 text-sm", lg: "size-24 text-2xl" } as const;
const PIXELS = { sm: 40, lg: 96 } as const;

export function UserAvatar({
  src,
  initials,
  size = "sm",
  className,
}: {
  src: string | null;
  initials: string;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const box = cn("relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-soft font-semibold text-primary", SIZES[size], className);
  if (!src) {
    return (
      <span aria-hidden className={box}>
        {initials}
      </span>
    );
  }
  return (
    <span aria-hidden className={box}>
      {/* Served by our own API to its owner, already 256 px: no optimisation step needed. */}
      <Image src={src} alt="" width={PIXELS[size]} height={PIXELS[size]} unoptimized className="size-full object-cover" />
    </span>
  );
}
