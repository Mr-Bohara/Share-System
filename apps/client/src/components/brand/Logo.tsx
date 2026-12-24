import { cn } from "@/lib/utils";
import Link from "next/link";

/**
 * BeatSync Plus brand mark: a rounded tile with four equalizer bars and a
 * play-shaped notch. The mark works on dark surfaces at 20px and up.
 */
export const BrandMark = ({ className, size = 32 }: { className?: string; size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={cn("shrink-0", className)}
  >
    <defs>
      <linearGradient id="bs-mark-bg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
        <stop stopColor="#7C3AED" />
        <stop offset="1" stopColor="#4F46E5" />
      </linearGradient>
      <linearGradient id="bs-mark-wave" x1="12" y1="18" x2="52" y2="46" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FFFFFF" />
        <stop offset="1" stopColor="#A5F3FC" />
      </linearGradient>
    </defs>
    <rect width="64" height="64" rx="18" fill="url(#bs-mark-bg)" />
    <rect width="64" height="64" rx="18" fill="url(#bs-mark-bg)" opacity="0.35" />
    <rect x="13" y="27" width="6" height="14" rx="3" fill="url(#bs-mark-wave)" />
    <rect x="23" y="17" width="6" height="30" rx="3" fill="url(#bs-mark-wave)" />
    <rect x="33" y="22" width="6" height="24" rx="3" fill="url(#bs-mark-wave)" />
    <rect x="43" y="28" width="6" height="12" rx="3" fill="url(#bs-mark-wave)" />
    <circle cx="48" cy="16" r="5" fill="#22D3EE" />
  </svg>
);

export const BrandWordmark = ({ className }: { className?: string }) => (
  <span className={cn("flex items-center gap-1.5 font-display text-[17px] font-semibold tracking-tight text-foreground", className)}>
    BeatSync
    <span className="rounded-md bg-primary/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-primary-200 ring-1 ring-inset ring-primary/30">
      Plus
    </span>
  </span>
);

export const BrandLogo = ({
  href = "/",
  className,
  size = 30,
  showWordmark = true,
}: {
  href?: string;
  className?: string;
  size?: number;
  showWordmark?: boolean;
}) => (
  <Link
    href={href}
    aria-label="BeatSync Plus home"
    className={cn("inline-flex items-center gap-2.5 rounded-xl transition-opacity hover:opacity-90", className)}
  >
    <BrandMark size={size} />
    {showWordmark ? <BrandWordmark /> : null}
  </Link>
);
