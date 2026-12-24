"use client";

import { BrandLogo } from "@/components/brand/Logo";
import { SOCIAL_LINKS } from "@/constants";
import { ArrowRight, Music2 } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { FaDiscord, FaGithub } from "react-icons/fa";

export const LandingHeader = () => (
  <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-background/75 backdrop-blur-xl">
    <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 sm:px-8">
      <BrandLogo />
      <nav className="flex items-center gap-1.5 sm:gap-3" aria-label="Primary">
        <Link
          href="/join"
          className="inline-flex h-9 items-center rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:px-4"
        >
          Join room
        </Link>
        <Link href="/create" className="brand-btn-primary h-9 px-4 text-[13px] sm:px-5 sm:text-sm">
          Create room
        </Link>
      </nav>
    </div>
  </header>
);

export const LandingFooter = () => (
  <footer className="border-t border-white/[0.06] bg-black/20">
    <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-xs text-muted-foreground sm:flex-row sm:px-8">
      <div className="flex items-center gap-2.5">
        <Music2 className="size-4 text-primary-300" />
        <span>BeatSync Plus · Open source synchronized listening</span>
      </div>
      <div className="flex items-center gap-5">
        <a
          href={SOCIAL_LINKS.github}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 transition-colors hover:text-foreground"
        >
          <FaGithub className="size-4" />
          GitHub
        </a>
        <a
          href={SOCIAL_LINKS.discord}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 transition-colors hover:text-foreground"
        >
          <FaDiscord className="size-4" />
          Community
        </a>
      </div>
    </div>
  </footer>
);

/** Shared frame for the Create Room and Join Room pages. */
export const AuthPageShell = ({
  eyebrow,
  title,
  description,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) => (
  <div className="flex min-h-dvh flex-col">
    <header className="border-b border-white/[0.06] bg-background/60 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 sm:px-8">
        <BrandLogo />
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          Home
          <ArrowRight className="size-3.5" />
        </Link>
      </div>
    </header>

    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-5 py-12 sm:px-8">
      <div className="brand-card animate-fade-up p-6 sm:p-8">
        <p className="brand-eyebrow mb-2">{eyebrow}</p>
        <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
        <div className="mt-7">{children}</div>
        {footer ? <div className="mt-6 border-t border-white/[0.06] pt-5 text-sm text-muted-foreground">{footer}</div> : null}
      </div>
      <p className="mt-6 text-center text-xs leading-relaxed text-muted-foreground/80">
        Rooms are temporary. They live in server memory and disappear after the session ends or the server restarts.
      </p>
    </main>
  </div>
);
