"use client";

import { BrandLogo } from "@/components/brand/Logo";
import Link from "next/link";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center px-5 text-center">
      <BrandLogo className="absolute left-5 top-5 sm:left-8 sm:top-8" />
      <p className="brand-eyebrow mb-3">Something went wrong</p>
      <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">The music stopped.</h1>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">
        An unexpected error occurred while opening this page. You can try again or go back home. Room data stays on the
        server in memory and is not lost by reloading this page.
      </p>
      {error.digest ? <p className="mt-2 font-mono text-[11px] text-muted-foreground/70">Reference: {error.digest}</p> : null}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={reset} className="brand-btn-primary cursor-pointer">
          Try again
        </button>
        <Link href="/" className="brand-btn-secondary">
          Go home
        </Link>
      </div>
    </main>
  );
}
