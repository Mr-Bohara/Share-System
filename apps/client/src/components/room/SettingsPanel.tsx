"use client";

import { BrandLogo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GlobalVolumeControl } from "@/components/dashboard/GlobalVolumeControl";
import { LowPassControl } from "@/components/dashboard/LowPassControl";
import { NudgeControl } from "@/components/dashboard/NudgeControl";
import { PlaybackPermissions } from "@/components/dashboard/PlaybackPermissions";
import { useGlobalStore } from "@/store/global";
import { sendWSRequest } from "@/utils/ws";
import { ClientActionEnum } from "@beatsync/shared";
import { LogOut, ShieldCheck, TimerReset } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

/** Room settings: playback permissions, room volume, audio tweaks, and host end-session. */
export const SettingsPanel = () => {
  const currentUser = useGlobalStore((state) => state.currentUser);
  const socket = useGlobalStore((state) => state.socket);
  const sessionEnded = useGlobalStore((state) => state.sessionEnded);
  const isHost = currentUser?.isAdmin || false;
    const [confirmEnd, setConfirmEnd] = useState(false);
  const [ending, setEnding] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const handleEndSession = () => {
    if (!socket || socket.readyState !== WebSocket.OPEN || ending) return;
    setEnding(true);
    sendWSRequest({ ws: socket, request: { type: ClientActionEnum.enum.END_SESSION } });
    setConfirmEnd(false);
  };

  return (
    <div className="space-y-4">
      {/* Host controls */}
      <section className="brand-card-subtle p-4" aria-labelledby="host-heading">
        <div className="mb-1 flex items-center gap-2">
          <ShieldCheck className="size-4 text-primary-300" />
          <h3 id="host-heading" className="text-sm font-semibold text-foreground">
            Host controls
          </h3>
        </div>
        {isHost ? (
          <>
            <p className="text-xs leading-relaxed text-muted-foreground">
              The host controls playback and can end the session for everyone. Ending a session removes the room from
              memory at once.
            </p>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="mt-3 w-full rounded-full"
              disabled={ending || sessionEnded}
              onClick={() => setConfirmEnd(true)}
            >
              <LogOut className="size-3.5" />
              {ending ? "Ending session..." : "End session for everyone"}
            </Button>
          </>
        ) : (
          <p className="text-xs leading-relaxed text-muted-foreground">
            You joined as a member. Only the host can end the session or change playback permissions. You can still
            add and reorder videos in the shared queue.
          </p>
        )}
      </section>

      {/* Permissions + room volume */}
      <section className="brand-card-subtle overflow-hidden pb-3" aria-labelledby="playback-settings-heading">
        <h3 id="playback-settings-heading" className="sr-only">
          Playback settings
        </h3>
        <PlaybackPermissions />
        <div className="mx-4 my-1 h-px bg-white/[0.06]" />
        <GlobalVolumeControl isMobile />
        <div className="mx-4 my-1 h-px bg-white/[0.06]" />
        <button
          type="button"
          className="flex w-full items-center justify-between px-4 py-2 text-left text-xs font-medium text-muted-foreground hover:text-foreground"
          onClick={() => setShowAdvanced((value) => !value)}
          aria-expanded={showAdvanced}
        >
          <span>Advanced / Lab tools</span>
          <span>{showAdvanced ? "Hide" : "Show"}</span>
        </button>
        {showAdvanced ? (
          <>
            <LowPassControl isMobile />
            <div className="mx-4 my-1 h-px bg-white/[0.06]" />
            <div className="px-4 pt-3">
              <p className="brand-eyebrow mb-2">Timing nudge & metronome</p>
              <NudgeControl />
            </div>
          </>
        ) : null}
      </section>

      {/* Temporary session note */}
      <section className="brand-card-subtle flex items-start gap-2.5 p-4">
        <TimerReset className="mt-0.5 size-4 shrink-0 text-brand-aqua" />
        <div>
          <h3 className="text-xs font-semibold text-foreground">Temporary session</h3>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            Room code, queue, playback state, and members stay in server memory only. Nothing is saved to a database.
            When the host ends the session, everyone leaves, or the server restarts, the room data is removed.
          </p>
        </div>
      </section>

      <Link href="/" className="brand-btn-secondary h-9 w-full text-xs">
        <LogOut className="size-3.5" /> Leave room
      </Link>

      <Dialog open={confirmEnd} onOpenChange={setConfirmEnd}>
        <DialogContent className="max-w-sm border-white/10 bg-[#11111d] text-foreground">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display text-base">
              <BrandLogo href="#" className="pointer-events-none" size={22} showWordmark={false} />
              End this session?
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-muted-foreground">
              Every member is notified and disconnected. The queue, playlist, messages, and playback state are removed
              from server memory. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button type="button" variant="secondary" size="sm" className="rounded-full" onClick={() => setConfirmEnd(false)}>
              Keep listening
            </Button>
            <Button type="button" variant="destructive" size="sm" className="rounded-full" onClick={handleEndSession}>
              End session
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
