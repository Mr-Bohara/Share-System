"use client";

import { StatusDot } from "@/components/brand/States";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn, formatTime } from "@/lib/utils";
import { youtubePlayer } from "@/lib/youtube/player";
import { useCanMutate, useGlobalStore } from "@/store/global";
import { useYouTubeStore } from "@/store/youtube";
import { PlaybackControlsPermissionsEnum } from "@beatsync/shared";
import { AlertTriangle, Loader2, MonitorPlay, Pause, Play, SkipBack, SkipForward, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";

const PLAYER_CONTAINER_ID = "yt-player-container";

const PlayerOverlay = ({ children }: { children: React.ReactNode }) => (
  <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#0B0B0D]/88 px-4">{children}</div>
);

const transportButtonClass =
  "inline-flex size-10 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-foreground transition-colors hover:border-white/25 hover:bg-white/[0.09] disabled:cursor-not-allowed disabled:opacity-35";

/**
 * Large shared YouTube player with synced transport controls and this-device volume.
 * Playback state is owned by the server; this stage only shows it and asks the host's
 * store to send requests.
 */
export const PlayerStage = () => {
  const queue = useYouTubeStore((state) => state.queue);
  const currentTrackId = useYouTubeStore((state) => state.currentTrackId);
  const isPlaying = useYouTubeStore((state) => state.isPlaying);
  const playerReady = useYouTubeStore((state) => state.playerReady);
  const playerError = useYouTubeStore((state) => state.playerError);
  const needsUserGesture = useYouTubeStore((state) => state.needsUserGesture);
  const isBuffering = useYouTubeStore((state) => state.isBuffering);
  const localVolume = useYouTubeStore((state) => state.localVolume);

  const canMutate = useCanMutate();
  const permissions = useGlobalStore((state) => state.playbackControlsPermissions);
  const hostName = useGlobalStore((state) => state.connectedClients.find((client) => client.isAdmin)?.username);
  const isSynced = useGlobalStore((state) => state.isSynced);

  const [displayPosition, setDisplayPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dragPosition, setDragPosition] = useState(0);

  const currentTrack = queue.find((track) => track.trackId === currentTrackId) ?? null;

  // Create the IFrame player once for this stage.
  useEffect(() => {
    youtubePlayer
      .init(PLAYER_CONTAINER_ID, {
        onReady: () => useYouTubeStore.getState().handlePlayerReady(),
        onStateChange: (playerState) => useYouTubeStore.getState().handlePlayerStateChange(playerState),
        onError: (code) => useYouTubeStore.getState().handlePlayerError(code),
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : "Could not load the YouTube player.";
        useYouTubeStore.getState().setNotice(message);
      });
  }, []);

  // Poll the player for the visible time and duration.
  useEffect(() => {
    const tick = () => {
      const state = useYouTubeStore.getState();
      setDisplayPosition(state.isPlaying ? state.getExpectedPosition() : state.positionSeconds);
      const playerDuration = youtubePlayer.getDuration();
      if (playerDuration > 0) setDuration(playerDuration);
    };
    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, []);

  const handleSeekCommit = (value: number[]) => {
    if (!canMutate) return;
    const next = value[0] ?? 0;
    setDisplayPosition(next);
    setIsDragging(false);
    useYouTubeStore.getState().seek(next);
  };

  const sliderValue = isDragging ? dragPosition : displayPosition;
  const hostLabel = hostName ? `Host: ${hostName}` : "Host: none yet";
  const roleHint =
    permissions === PlaybackControlsPermissionsEnum.enum.EVERYONE
      ? "Everyone can control playback"
      : canMutate
        ? "You are the host: you control playback"
        : "Only the host controls playback";

  return (
    <section className="brand-card overflow-hidden" aria-labelledby="player-heading">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-white/[0.06] px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-lg bg-red-500/15 text-red-400">
            <MonitorPlay className="size-4" />
          </span>
          <h2 id="player-heading" className="font-display text-sm font-semibold tracking-tight text-foreground">
            YouTube Watch Party
          </h2>
        </div>
        <div className="ml-auto flex items-center gap-2 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1">
            <StatusDot
              tone={isBuffering ? "warning" : isPlaying && isSynced ? "success" : "neutral"}
              pulse={isPlaying && !isBuffering}
            />
            {isBuffering ? "YouTube buffering" : isPlaying ? "Playing in sync" : currentTrack ? "Paused" : "Idle"}
          </span>
          <span className="hidden rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 sm:inline">
            {hostLabel}
          </span>
        </div>
      </div>

      <div className="space-y-4 p-3 sm:p-5">
        {/* Embedded player */}
        <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/[0.07] bg-black">
          <div id={PLAYER_CONTAINER_ID} className="h-full w-full" />

          {!currentTrack && !playerReady ? (
            <PlayerOverlay>
              {queue.length === 0 ? (
                <div className="px-4 text-center">
                  <span className="mx-auto mb-3 flex size-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-primary-200">
                    <MonitorPlay className="size-5" />
                  </span>
                  <p className="text-sm font-medium text-foreground">Add a YouTube link to watch together</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Videos, Shorts, YouTube Music links, and playlists are supported.
                  </p>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin text-primary" />
                  Loading YouTube player...
                </div>
              )}
            </PlayerOverlay>
          ) : null}

          {currentTrack && !playerReady ? (
            <PlayerOverlay>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin text-primary" />
                Loading YouTube player...
              </div>
            </PlayerOverlay>
          ) : null}

          {currentTrack && playerError ? (
            <PlayerOverlay>
              <div className="max-w-sm text-center">
                <AlertTriangle className="mx-auto mb-2 size-6 text-amber-400" />
                <p className="text-sm text-foreground">{playerError}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  The host can skip to another video with the next button.
                </p>
                {canMutate ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="mt-3 rounded-full"
                    onClick={() => useYouTubeStore.getState().enablePlayback()}
                  >
                    Try again
                  </Button>
                ) : null}
              </div>
            </PlayerOverlay>
          ) : null}

          {currentTrack && needsUserGesture && !playerError ? (
            <PlayerOverlay>
              <div className="px-4 text-center">
                <p className="mb-3 text-sm text-foreground">Your browser blocked video autoplay.</p>
                <Button size="sm" className="rounded-full" onClick={() => useYouTubeStore.getState().enablePlayback()}>
                  <Play className="size-4" />
                  Click to start video
                </Button>
              </div>
            </PlayerOverlay>
          ) : null}

          {currentTrack && isBuffering && !playerError && !needsUserGesture ? (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/40">
              <div className="flex items-center gap-2 rounded-full bg-black/75 px-3 py-1.5 text-xs text-white">
                <Loader2 className="size-3.5 animate-spin" />
                YouTube is buffering this video
              </div>
            </div>
          ) : null}

          {currentTrack?.unavailable ? (
            <div className="pointer-events-none absolute left-2 top-2 z-20 rounded-md bg-amber-400/95 px-2 py-0.5 text-[11px] font-medium text-black">
              Unavailable or embedding blocked
            </div>
          ) : null}
        </div>

        {/* Now playing */}
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <div className="min-w-0">
            {currentTrack ? (
              <>
                <p className="truncate text-sm font-medium text-foreground">{currentTrack.title}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {currentTrack.author ? `${currentTrack.author} · ` : ""}
                  {isPlaying ? "Playing in sync with everyone" : "Paused"}
                </p>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">
                {queue.length > 0
                  ? "No video selected yet. The host can start the first video from the queue."
                  : "Queue is empty. Add a link from the Shared queue panel."}
              </p>
            )}
          </div>
          <p className="shrink-0 text-[11px] text-muted-foreground">{roleHint}</p>
        </div>

        {/* Transport controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            aria-label="Previous video"
            className={transportButtonClass}
            disabled={!canMutate || queue.length === 0}
            onClick={() => useYouTubeStore.getState().prev()}
          >
            <SkipBack className="size-4" />
          </button>
          <button
            type="button"
            aria-label={isPlaying ? "Pause video" : "Play video"}
            className={cn(
              transportButtonClass,
              "border-transparent bg-primary text-primary-foreground hover:border-transparent hover:bg-primary-600"
            )}
            disabled={!canMutate || queue.length === 0}
            onClick={() => {
              const state = useYouTubeStore.getState();
              if (state.isPlaying) state.pause();
              else state.play();
            }}
          >
            {isPlaying ? <Pause className="size-4 fill-current" /> : <Play className="size-4 fill-current" />}
          </button>
          <button
            type="button"
            aria-label="Next video"
            className={transportButtonClass}
            disabled={!canMutate || queue.length === 0}
            onClick={() => useYouTubeStore.getState().next()}
          >
            <SkipForward className="size-4" />
          </button>

          <span className="min-w-10 text-right font-mono text-[11px] tabular-nums text-muted-foreground">
            {formatTime(sliderValue)}
          </span>
          <Slider
            value={[sliderValue]}
            min={0}
            max={duration > 0 ? duration : 1}
            step={0.1}
            disabled={!canMutate || !currentTrack || duration <= 0}
            className="flex-1"
            aria-label="Seek video"
            onValueChange={(value) => {
              if (!canMutate) return;
              setIsDragging(true);
              setDragPosition(value[0] ?? 0);
            }}
            onValueCommit={handleSeekCommit}
          />
          <span className="min-w-10 font-mono text-[11px] tabular-nums text-muted-foreground">
            {duration > 0 ? formatTime(duration) : "--:--"}
          </span>
        </div>

        {/* This-device volume (not shared) */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Volume2 className="size-4 shrink-0 text-muted-foreground" />
          <span className="shrink-0 text-[11px] text-muted-foreground">This device volume</span>
          <Slider
            value={[Math.round(localVolume * 100)]}
            min={0}
            max={100}
            step={1}
            className="flex-1"
            aria-label="This device video volume"
            onValueChange={(value) => useYouTubeStore.getState().setLocalVolume((value[0] ?? 0) / 100)}
          />
          <span className="min-w-9 text-right font-mono text-[11px] tabular-nums text-muted-foreground">
            {Math.round(localVolume * 100)}%
          </span>
        </div>
      </div>
    </section>
  );
};
