import { BrandLogo } from "@/components/brand/Logo";
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center px-5 text-center">
      <BrandLogo className="absolute left-5 top-5 sm:left-8 sm:top-8" />
      <p className="brand-eyebrow mb-3">Error 404</p>
      <h1 className="font-display text-5xl font-semibold tracking-tight sm:text-6xl">
        <span className="brand-gradient-text">Lost the beat.</span>
      </h1>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">
        This page does not exist. It may have been removed, or the link is wrong.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link href="/" className="brand-btn-primary">
          Go home
        </Link>
        <Link href="/join" className="brand-btn-secondary">
          Join a room
        </Link>
      </div>
    </main>
  );
}
