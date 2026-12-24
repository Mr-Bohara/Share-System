"use client";

import { BrandMark } from "@/components/brand/Logo";
import { useGlobalStore } from "@/store/global";
import { Clock3, LogOut, Power, ServerCrash } from "lucide-react";
import Link from "next/link";

const COPY = {
  host: {
    icon: LogOut,
    eyebrow: "Session ended",
    title: "The host ended this session",
    text: "The room was closed for everyone. The queue, playlist, messages, and playback state were removed from server memory.",
  },
  shutdown: {
    icon: ServerCrash,
    eyebrow: "Server restart",
    title: "The server is restarting",
    text: "Rooms are temporary and live in memory only. After a server restart, the room data is gone. Create a new room to listen again.",
  },
  empty: {
    icon: Clock3,
    eyebrow: "Room closed",
    title: "This room was closed",
    text: "Nobody stayed in the room during the reconnect grace period, so the temporary room was removed.",
  },
  idle: {
    icon: Clock3,
    eyebrow: "Room closed",
    title: "This room was closed",
    text: "The room was inactive for too long, so the temporary session was removed from memory.",
  },
} as const;

/** Shown when the server ends the room (host end, cleanup, or shutdown). */
export const SessionEndedOverlay = () => {
  const sessionEnded = useGlobalStore((state) => state.sessionEnded);
  const reason = useGlobalStore((state) => state.sessionEndedReason) ?? "host";
  const message = useGlobalStore((state) => state.sessionEndedMessage);

  if (!sessionEnded) return null;

  const copy = COPY[reason];
  const Icon = copy.icon;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#07070c]/95 px-5 backdrop-blur-md"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="session-ended-title"
    >
      <div className="brand-card w-full max-w-md p-6 text-center sm:p-8">
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-primary/15 text-primary-200 ring-1 ring-inset ring-primary/25">
          <Icon className="size-5" />
        </div>
        <p className="brand-eyebrow mb-2">{copy.eyebrow}</p>
        <h1 id="session-ended-title" className="font-display text-2xl font-semibold tracking-tight">
          {copy.title}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{message ?? copy.text}</p>
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Link href="/create" className="brand-btn-primary">
            <Power className="size-4" /> Create a new room
          </Link>
          <Link href="/" className="brand-btn-secondary">
            Go home
          </Link>
        </div>
        <div className="mt-6 flex items-center justify-center gap-2 text-[11px] text-muted-foreground">
          <BrandMark size={16} />
          Rooms live in memory only
        </div>
      </div>
    </div>
  );
};
