"use client";

import { EmptyState } from "@/components/brand/States";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useCanMutate } from "@/store/global";
import { useYouTubeStore } from "@/store/youtube";
import { parseYouTubeUrl } from "@beatsync/shared";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ListMusic,
  Loader2,
  MonitorPlay,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import { useState } from "react";

const iconButtonClass =
  "inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30";

/** Shared YouTube playlist queue with add form and per-item queue actions. */
export const YouTubeQueuePanel = () => {
  const queue = useYouTubeStore((state) => state.queue);
  const currentTrackId = useYouTubeStore((state) => state.currentTrackId);
  const isPlaying = useYouTubeStore((state) => state.isPlaying);
  const isAdding = useYouTubeStore((state) => state.isAdding);
  const notice = useYouTubeStore((state) => state.notice);
  const canMutate = useCanMutate();

  const [urlInput, setUrlInput] = useState("");

  const handleAdd = (event: React.FormEvent) => {
    event.preventDefault();
    const url = urlInput.trim();
    if (!url) return;
    if (parseYouTubeUrl(url).ok) {
      setUrlInput("");
    }
    useYouTubeStore.getState().addFromInput(url);
  };

  const total = queue.length;

  return (
    <section className="brand-card overflow-hidden" aria-labelledby="shared-queue-heading">
      <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.06] px-4 py-3 sm:px-5">
        <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary-200">
          <ListMusic className="size-4" />
        </span>
        <h2 id="shared-queue-heading" className="font-display text-sm font-semibold tracking-tight">
          Shared queue
        </h2>
        <span className="ml-auto rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-[11px] text-muted-foreground">
          {total} {total === 1 ? "video" : "videos"}
        </span>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        <form onSubmit={handleAdd} className="flex items-center gap-2">
          <Input
            value={urlInput}
            onChange={(event) => setUrlInput(event.target.value)}
            placeholder={
              canMutate ? "Paste a YouTube video, Shorts, Music, or playlist URL" : "Only the host can add videos"
            }
            aria-label="YouTube URL"
            className="h-10 rounded-xl border-border bg-background text-sm"
            disabled={isAdding || !canMutate}
          />
          <Button
            type="submit"
            size="sm"
            className="h-10 shrink-0 rounded-xl px-4"
            disabled={isAdding || !canMutate || !urlInput.trim()}
          >
            {isAdding ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
            {isAdding ? "Adding" : "Add"}
          </Button>
        </form>

        {notice ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-xs text-amber-200"
          >
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
            <span>{notice}</span>
          </div>
        ) : null}

        {total === 0 ? (
          <EmptyState
            icon={MonitorPlay}
            title="No videos in the shared queue"
            description="Paste a YouTube link above to add one video. Paste a playlist link to add up to 100 videos at once."
          />
        ) : (
          <ul className="max-h-80 space-y-1.5 overflow-y-auto pr-1 scrollbar-thin">
            {queue.map((track, index) => {
              const isCurrent = track.trackId === currentTrackId;
              return (
                <li
                  key={track.trackId}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl border px-2 py-2 transition-colors sm:gap-3",
                    isCurrent
                      ? "border-primary/40 bg-primary/10"
                      : "border-white/[0.06] bg-white/[0.02] hover:border-white/10"
                  )}
                >
                  <span className="w-5 shrink-0 text-center font-mono text-[11px] tabular-nums text-muted-foreground">
                    {index + 1}
                  </span>
                  {track.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- remote YouTube thumbnails
                    <img
                      src={track.thumbnailUrl}
                      alt=""
                      loading="lazy"
                      className="h-9 w-16 shrink-0 rounded-lg bg-white/5 object-cover"
                    />
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <p className={cn("truncate text-xs", isCurrent ? "font-medium text-white" : "text-foreground")}>
                      {track.title}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {isCurrent && isPlaying ? "Now playing · " : ""}
                      {track.author ? `${track.author} · ` : ""}
                      {track.unavailable ? "Unavailable or blocked" : `added by ${track.addedBy ?? "someone"}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      aria-label="Play this video"
                      title="Play this video"
                      className={iconButtonClass}
                      disabled={!canMutate}
                      onClick={() => useYouTubeStore.getState().playTrack(track.trackId)}
                    >
                      <Play className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Move up"
                      title="Move up"
                      className={iconButtonClass}
                      disabled={!canMutate || index === 0}
                      onClick={() => useYouTubeStore.getState().moveTrack(track.trackId, -1)}
                    >
                      <ChevronUp className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Move down"
                      title="Move down"
                      className={iconButtonClass}
                      disabled={!canMutate || index === queue.length - 1}
                      onClick={() => useYouTubeStore.getState().moveTrack(track.trackId, 1)}
                    >
                      <ChevronDown className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Remove from queue"
                      title="Remove from queue"
                      className={cn(iconButtonClass, "hover:text-red-400")}
                      disabled={!canMutate}
                      onClick={() => useYouTubeStore.getState().removeTrack(track.trackId)}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
};
