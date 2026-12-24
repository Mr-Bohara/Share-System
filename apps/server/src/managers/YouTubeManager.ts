import {
  epochNow,
  getYouTubeThumbnailUrl,
  getYouTubeWatchUrl,
  type YouTubePlaybackStateType,
  type YouTubeTrackType,
} from "@beatsync/shared";
import { sendBroadcast, sendToClient } from "@/utils/responses";
import type { BunServer, WSData } from "@/utils/websocket";
import { nanoid } from "nanoid";
import type { ServerWebSocket } from "bun";

/** Only the scheduling method is needed from RoomManager. */
export interface RoomScheduler {
  getScheduledExecutionTime(opts?: { extraOffsetMs: number }): number;
}

export interface YouTubeTrackInput {
  videoId: string;
  title: string;
  author?: string;
  thumbnailUrl?: string;
  sourceUrl?: string;
}

export interface YouTubeBackupState {
  queue: YouTubeTrackType[];
  currentTrackId: string | null;
  isPlaying: boolean;
  positionSeconds: number;
}

/**
 * Per-room server-authoritative YouTube queue and playback state.
 * All clients receive the same state and time-scheduled commands.
 */
export class YouTubeManager {
  private queue: YouTubeTrackType[] = [];
  private currentTrackId: string | null = null;
  private isPlaying = false;
  /** Playback position at stateTime (server epoch ms). */
  private positionSeconds = 0;
  private stateTime = 0;

  constructor(private readonly roomId: string) {}

  // ── State helpers ────────────────────────────────────────────────

  private extrapolatedPosition(now = epochNow()): number {
    if (!this.isPlaying) return this.positionSeconds;
    return Math.max(0, this.positionSeconds + (now - this.stateTime) / 1000);
  }

  getQueue(): YouTubeTrackType[] {
    return this.queue;
  }

  hasVideo(videoId: string): boolean {
    return this.queue.some((track) => track.videoId === videoId);
  }

  getCurrentTrack(): YouTubeTrackType | null {
    return this.queue.find((track) => track.trackId === this.currentTrackId) ?? null;
  }

  getSnapshot(): YouTubePlaybackStateType {
    const now = epochNow();
    return {
      queue: this.queue.map((track) => ({ ...track })),
      currentTrackId: this.currentTrackId,
      isPlaying: this.isPlaying,
      positionSeconds: this.extrapolatedPosition(now),
      serverTime: now,
    };
  }

  emitState(server: BunServer): void {
    sendBroadcast({
      server,
      roomId: this.roomId,
      message: {
        type: "ROOM_EVENT",
        event: { type: "YOUTUBE_STATE", state: this.getSnapshot() },
      },
    });
  }

  /** Send the current state to one client (late join or reconnect). */
  sendStateToClient(ws: ServerWebSocket<WSData>): void {
    sendToClient({
      ws,
      message: {
        type: "ROOM_EVENT",
        event: { type: "YOUTUBE_STATE", state: this.getSnapshot() },
      },
    });
  }

  private broadcastScheduled(
    server: BunServer,
    executeAt: number,
    scheduledAction:
      | { type: "YOUTUBE_PLAY"; trackId: string; videoId: string; positionSeconds: number }
      | { type: "YOUTUBE_PAUSE"; positionSeconds: number }
      | { type: "YOUTUBE_SEEK"; trackId: string; positionSeconds: number }
  ): void {
    sendBroadcast({
      server,
      roomId: this.roomId,
      message: {
        type: "SCHEDULED_ACTION",
        serverTimeToExecute: executeAt,
        scheduledAction,
      },
    });
  }

  // ── Queue operations ─────────────────────────────────────────────

  addTracks(
    addedBy: string,
    tracks: YouTubeTrackInput[],
    server: BunServer
  ): { added: number; skippedDuplicates: number } {
    const existingVideoIds = new Set(this.queue.map((track) => track.videoId));
    let added = 0;
    let skippedDuplicates = 0;

    for (const input of tracks) {
      if (existingVideoIds.has(input.videoId)) {
        skippedDuplicates++;
        continue;
      }
      existingVideoIds.add(input.videoId);
      this.queue.push({
        trackId: nanoid(10),
        videoId: input.videoId,
        title: input.title,
        author: input.author,
        thumbnailUrl: input.thumbnailUrl ?? getYouTubeThumbnailUrl(input.videoId),
        sourceUrl: input.sourceUrl ?? getYouTubeWatchUrl(input.videoId),
        addedBy,
        unavailable: false,
      });
      added++;
    }

    if (added > 0) {
      this.emitState(server);
    }
    return { added, skippedDuplicates };
  }

  removeTrack(trackId: string, server: BunServer): boolean {
    const index = this.queue.findIndex((track) => track.trackId === trackId);
    if (index < 0) return false;

    this.queue.splice(index, 1);

    if (this.currentTrackId === trackId) {
      const nextTrack = this.queue[index] ?? this.queue[index - 1] ?? null;
      this.currentTrackId = nextTrack?.trackId ?? null;
      this.isPlaying = false;
      this.positionSeconds = 0;
      this.stateTime = epochNow();
    }

    this.emitState(server);
    return true;
  }

  reorder(trackIds: string[], server: BunServer): boolean {
    const byId = new Map(this.queue.map((track) => [track.trackId, track]));
    const ordered: YouTubeTrackType[] = [];
    const used = new Set<string>();

    for (const id of trackIds) {
      const track = byId.get(id);
      if (track && !used.has(id)) {
        ordered.push(track);
        used.add(id);
      }
    }
    for (const track of this.queue) {
      if (!used.has(track.trackId)) {
        ordered.push(track);
        used.add(track.trackId);
      }
    }

    const changed = ordered.some((track, index) => track.trackId !== this.queue[index]?.trackId);
    if (!changed) return false;

    this.queue = ordered;
    this.emitState(server);
    return true;
  }

  // ── Playback operations (server-authoritative, time scheduled) ───

  play(
    room: RoomScheduler,
    server: BunServer,
    options: { trackId?: string; positionSeconds?: number } = {}
  ): boolean {
    if (this.queue.length === 0) return false;

    let track: YouTubeTrackType | undefined;
    if (options.trackId) {
      track = this.queue.find((item) => item.trackId === options.trackId);
      if (!track) return false;
    } else {
      track =
        this.queue.find((item) => item.trackId === this.currentTrackId) ?? this.queue[0];
    }

    const now = epochNow();
    const switchingTrack = track.trackId !== this.currentTrackId;

    let positionNow: number;
    if (options.positionSeconds !== undefined) {
      positionNow = options.positionSeconds;
    } else if (switchingTrack) {
      positionNow = 0;
    } else {
      positionNow = this.extrapolatedPosition(now);
    }
    positionNow = Math.max(0, positionNow);

    const executeAt = room.getScheduledExecutionTime();
    const delaySeconds = Math.max(0, (executeAt - now) / 1000);

    this.currentTrackId = track.trackId;
    this.isPlaying = true;
    this.positionSeconds = positionNow;
    this.stateTime = now;

    this.emitState(server);
    this.broadcastScheduled(server, executeAt, {
      type: "YOUTUBE_PLAY",
      trackId: track.trackId,
      videoId: track.videoId,
      positionSeconds: positionNow + delaySeconds,
    });
    return true;
  }

  pause(room: RoomScheduler, server: BunServer, positionSeconds?: number): boolean {
    const track = this.getCurrentTrack();
    if (!track) return false;

    const now = epochNow();
    const wasPlaying = this.isPlaying;
    const positionNow = Math.max(0, positionSeconds ?? this.extrapolatedPosition(now));

    const executeAt = room.getScheduledExecutionTime();
    const delaySeconds = Math.max(0, (executeAt - now) / 1000);
    // While playing, the video keeps moving until the scheduled pause runs.
    const targetPosition = wasPlaying ? positionNow + delaySeconds : positionNow;

    this.isPlaying = false;
    this.positionSeconds = targetPosition;
    this.stateTime = now;

    this.emitState(server);
    this.broadcastScheduled(server, executeAt, {
      type: "YOUTUBE_PAUSE",
      positionSeconds: targetPosition,
    });
    return true;
  }

  seek(room: RoomScheduler, server: BunServer, positionSeconds: number): boolean {
    const track = this.getCurrentTrack();
    if (!track) return false;

    const now = epochNow();
    const position = Math.max(0, positionSeconds);
    const wasPlaying = this.isPlaying;

    const executeAt = room.getScheduledExecutionTime();
    const delaySeconds = Math.max(0, (executeAt - now) / 1000);
    const targetPosition = wasPlaying ? position + delaySeconds : position;

    this.positionSeconds = position;
    this.stateTime = now;

    this.emitState(server);
    this.broadcastScheduled(server, executeAt, {
      type: "YOUTUBE_SEEK",
      trackId: track.trackId,
      positionSeconds: targetPosition,
    });
    return true;
  }

  private startAtQueueIndex(index: number, room: RoomScheduler, server: BunServer): boolean {
    const track = this.queue[index];
    if (!track) return false;

    const now = epochNow();
    const executeAt = room.getScheduledExecutionTime();
    const delaySeconds = Math.max(0, (executeAt - now) / 1000);

    this.currentTrackId = track.trackId;
    this.isPlaying = true;
    this.positionSeconds = 0;
    this.stateTime = now;

    this.emitState(server);
    this.broadcastScheduled(server, executeAt, {
      type: "YOUTUBE_PLAY",
      trackId: track.trackId,
      videoId: track.videoId,
      positionSeconds: delaySeconds,
    });
    return true;
  }

  private currentIndex(): number {
    if (!this.currentTrackId) return -1;
    return this.queue.findIndex((track) => track.trackId === this.currentTrackId);
  }

  next(room: RoomScheduler, server: BunServer): boolean {
    if (this.queue.length === 0) return false;
    const index = this.currentIndex();
    const nextIndex = index < 0 ? 0 : (index + 1) % this.queue.length;
    return this.startAtQueueIndex(nextIndex, room, server);
  }

  prev(room: RoomScheduler, server: BunServer): boolean {
    if (this.queue.length === 0) return false;
    const index = this.currentIndex();
    const prevIndex = index <= 0 ? this.queue.length - 1 : index - 1;
    return this.startAtQueueIndex(prevIndex, room, server);
  }

  /** A client reports the current video ended. Advance once and ignore stale reports. */
  handleEnded(trackId: string, room: RoomScheduler, server: BunServer): void {
    if (trackId !== this.currentTrackId || !this.isPlaying) return;

    const index = this.currentIndex();
    if (index >= 0 && index + 1 < this.queue.length) {
      this.startAtQueueIndex(index + 1, room, server);
      return;
    }

    // End of queue: stop on the last track.
    this.isPlaying = false;
    this.positionSeconds = 0;
    this.stateTime = epochNow();
    this.emitState(server);
  }

  reportTrackError(trackId: string, server: BunServer): void {
    const track = this.queue.find((item) => item.trackId === trackId);
    if (!track || track.unavailable) return;
    track.unavailable = true;
    this.emitState(server);
  }

  // ── Backup / restore ─────────────────────────────────────────────

  createBackup(): YouTubeBackupState {
    return {
      queue: this.queue.map((track) => ({ ...track })),
      currentTrackId: this.currentTrackId,
      isPlaying: this.isPlaying,
      positionSeconds: this.extrapolatedPosition(epochNow()),
    };
  }

  restoreBackup(state: YouTubeBackupState): void {
    this.queue = state.queue.map((track) => ({ ...track, unavailable: track.unavailable ?? false }));
    this.currentTrackId =
      state.currentTrackId && this.queue.some((track) => track.trackId === state.currentTrackId)
        ? state.currentTrackId
        : (this.queue[0]?.trackId ?? null);
    this.isPlaying = state.isPlaying && this.currentTrackId !== null;
    this.positionSeconds = Math.max(0, state.positionSeconds);
    this.stateTime = epochNow();
  }
}
