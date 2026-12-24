"use client";

import { StatusDot } from "@/components/brand/States";
import { LandingFooter, LandingHeader } from "@/components/landing/LandingChrome";
import { ActiveRooms } from "@/components/ActiveRooms";
import { generateName } from "@/lib/randomNames";
import { useRoomStore } from "@/store/room";
import { fetchActiveRooms } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import {
  AudioLines,
  Clock3,
  ListMusic,
  MonitorPlay,
  ShieldCheck,
  Sparkles,
  Users,
  Waves,
} from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";

const FEATURES = [
  {
    icon: MonitorPlay,
    title: "Synced YouTube player",
    text: "Paste a video, Shorts, Music link, or playlist. The player is shared and stays in time for everyone.",
  },
  {
    icon: ListMusic,
    title: "One shared queue",
    text: "Anyone in the room can add tracks, reorder them, or remove them. The host controls playback.",
  },
  {
    icon: Waves,
    title: "Multi-device audio sync",
    text: "Use your own speakers on every device. Clock sync and nudge controls keep the sound together.",
  },
  {
    icon: Users,
    title: "Built for listening together",
    text: "See who is online, manage devices, set who can control playback, and chat in the room.",
  },
  {
    icon: Clock3,
    title: "Temporary by design",
    text: "No account, no database, no history. Rooms exist only in memory while the session is active.",
  },
  {
    icon: ShieldCheck,
    title: "Safe host controls",
    text: "Only the host can end the session or change permissions. Rate limits protect the server.",
  },
];

const STEPS = [
  { number: "01", title: "Create a room", text: "Pick a display name and start a room. You become the host." },
  { number: "02", title: "Share the code", text: "Send the 6-digit room code or link to friends." },
  { number: "03", title: "Press play together", text: "Add YouTube links, start the player, and listen in sync." },
];

export const LandingPage = () => {
  const username = useRoomStore((state) => state.username);
  const setUsername = useRoomStore((state) => state.setUsername);

  useEffect(() => {
    if (!username) setUsername(generateName());
  }, [username, setUsername]);

  const { data: active } = useQuery({
    queryKey: ["active-rooms"],
    queryFn: fetchActiveRooms,
    refetchInterval: 30_000,
  });
  const listeningNow = active ?? 0;

  return (
    <div className="flex min-h-dvh flex-col">
      <LandingHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div
            className="pointer-events-none absolute inset-0 -z-10"
            aria-hidden="true"
            style={{
              background:
                "radial-gradient(600px 320px at 18% 0%, rgba(139,92,246,0.28), transparent 65%), radial-gradient(520px 320px at 86% 12%, rgba(34,211,238,0.16), transparent 60%)",
            }}
          />
          <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 pb-16 pt-14 sm:px-8 sm:pb-24 sm:pt-20 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
            <div className="animate-fade-up">
              <span className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-medium text-primary-200">
                <Sparkles className="size-3.5" />
                Synchronized listening rooms
              </span>
              <h1 className="mt-5 font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
                Every screen.
                <br />
                <span className="brand-gradient-text">One beat.</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                BeatSync Plus keeps YouTube videos and audio playing in sync across every device in the room. Share a
                code, queue together, and press play once.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/create" className="brand-btn-primary w-full sm:w-auto">
                  <AudioLines className="size-4" />
                  Create a room
                </Link>
                <Link href="/join" className="brand-btn-secondary w-full sm:w-auto">
                  Join with a code
                </Link>
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-2">
                  <StatusDot tone="success" pulse />
                  {listeningNow > 0 ? `${listeningNow} listening now` : "No active rooms yet"}
                </span>
                <span>Free and open source</span>
                <span>No sign-up</span>
              </div>
            </div>

            {/* Decorative product preview */}
            <div className="animate-fade-up relative mx-auto w-full max-w-md" style={{ animationDelay: "120ms" }}>
              <div className="brand-card overflow-hidden p-3">
                <div className="flex items-center justify-between px-2 pb-3 pt-1">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <StatusDot tone="primary" pulse />
                    Room 482 913
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Users className="size-3.5" /> 4 online
                  </div>
                </div>
                <div className="flex aspect-video items-center justify-center rounded-xl border border-white/[0.06] bg-gradient-to-br from-primary-900/60 via-[#0b0b16] to-cyan-900/30">
                  <div className="flex flex-col items-center gap-3">
                    <span className="flex size-14 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/20 backdrop-blur">
                      <span className="ml-1 block size-0 border-y-[10px] border-l-[16px] border-y-transparent border-l-white" />
                    </span>
                    <span className="text-xs text-white/70">Shared YouTube player</span>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-3 px-1">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-primary-400 to-brand-aqua" />
                  </div>
                  <span className="font-mono text-[11px] text-muted-foreground">1:42 / 3:33</span>
                </div>
                <div className="mt-3 space-y-1.5">
                  {["Neon Skyline — Midnight Drive", "Afterglow — Slow Motion", "Low Tide — Paper Planes"].map((track, i) => (
                    <div
                      key={track}
                      className={`flex items-center gap-3 rounded-lg border px-3 py-2 text-xs ${
                        i === 0
                          ? "border-primary/40 bg-primary/10 text-foreground"
                          : "border-white/[0.05] bg-white/[0.02] text-muted-foreground"
                      }`}
                    >
                      <span className="font-mono text-[10px] text-muted-foreground/70">{String(i + 1).padStart(2, "0")}</span>
                      <span className="truncate">{track}</span>
                      {i === 0 ? <StatusDot tone="success" pulse className="ml-auto" /> : null}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8 sm:py-20" aria-labelledby="features-heading">
          <div className="max-w-xl">
            <p className="brand-eyebrow mb-2">Built for shared listening</p>
            <h2 id="features-heading" className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              A listening room, not just a player
            </h2>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <article key={title} className="brand-card-subtle p-5 transition-colors hover:border-white/15">
                <span className="flex size-10 items-center justify-center rounded-xl bg-primary/15 text-primary-200 ring-1 ring-inset ring-primary/20">
                  <Icon className="size-5" />
                </span>
                <h3 className="mt-4 text-sm font-semibold text-foreground">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
              </article>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="border-y border-white/[0.06] bg-black/20" aria-labelledby="steps-heading">
          <div className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8 sm:py-16">
            <h2 id="steps-heading" className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              Start in three steps
            </h2>
            <ol className="mt-8 grid gap-4 md:grid-cols-3">
              {STEPS.map((step) => (
                <li key={step.number} className="brand-card-subtle p-5">
                  <span className="font-mono text-xs text-primary-300">{step.number}</span>
                  <h3 className="mt-2 text-base font-semibold text-foreground">{step.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Active rooms */}
        <section className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8" aria-labelledby="active-heading">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="brand-eyebrow mb-2">Live now</p>
              <h2 id="active-heading" className="font-display text-2xl font-semibold tracking-tight">
                Rooms playing right now
              </h2>
            </div>
            <Link href="/join" className="text-sm text-primary-300 transition-colors hover:text-primary-200">
              Join with a code →
            </Link>
          </div>
          <div className="mt-4">
            <ActiveRooms />
          </div>
        </section>

        {/* Privacy */}
        <section className="mx-auto w-full max-w-6xl px-5 pb-16 sm:px-8" aria-labelledby="privacy-heading">
          <div className="brand-card flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div className="max-w-2xl">
              <p className="brand-eyebrow mb-2">Privacy first</p>
              <h2 id="privacy-heading" className="font-display text-xl font-semibold tracking-tight sm:text-2xl">
                Temporary sessions, kept in memory
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                BeatSync Plus does not store music files, playlists, YouTube links, or room history. Room codes, queue
                items, and playback state stay in server RAM while the room is active. When the host ends the session,
                the room is empty, or the server restarts, the data is gone.
              </p>
            </div>
            <Link href="/create" className="brand-btn-primary shrink-0">
              Start a session
            </Link>
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  );
};
