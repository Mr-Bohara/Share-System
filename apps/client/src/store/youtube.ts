import { youtubePlayer, YT_STATE } from "@/lib/youtube/player";
import { useGlobalStore } from "@/store/global";
import { sendWSRequest } from "@/utils/ws";
import {
  ClientActionEnum,
  epochNow,
  parseYouTubeUrl,
  type WSRequestType,
  type YouTubePlaybackStateType,
  type YouTubeTrackType,
} from "@beatsync/shared";
import { toast } from "sonner";
import { create } from "zustand";

const VOLUME_STORAGE_KEY = "beatsync-youtube-device-volume";
const DEFAULT_VOLUME = 0.8;
const SYNC_LEAD_MS = 200;
const DRIFT_TOLERANCE_SECONDS = 0.35;
/** Wait so a following scheduled play/pause/seek can cancel a state-only reconcile. */
const STATE_RECONCILE_DELAY_MS = 80;
/** Ignore further drift seeks briefly after a seek, so buffering cannot loop. */
const DRIFT_COOLDOWN_MS = 5000;

// ── Module-level playback sync helpers ─────────────────────────────
interface PendingSync {
  track: YouTubeTrackType;
  targetServerTime: number;
  positionAtTarget: number;
  shouldPlay: boolean;
}

let syncTimer: ReturnType<typeof setTimeout> | null = null;
let autoplayCheckTimer: ReturnType<typeof setTimeout> | null = null;
let reconcileTimer: ReturnType<typeof setTimeout> | null = null;
let addTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
let pendingSync: PendingSync | null = null;
let loadedVideoId: string | null = null;
let endedReportedFor: string | null = null;
let errorReportedFor: string | null = null;
let lastDriftCorrectionAt = 0;

const loadLocalVolume = (): number => {
  try {
    if (typeof window === "undefined") return DEFAULT_VOLUME;
    const raw = window.localStorage.getItem(VOLUME_STORAGE_KEY);
    if (raw === null) return DEFAULT_VOLUME;
    const value = Number(raw);
    return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : DEFAULT_VOLUME;
  } catch {
    return DEFAULT_VOLUME;
  }
};

const getServerNow = (): number => epochNow() + useGlobalStore.getState().offsetEstimate;

const playerErrorMessage = (code: number): string => {
  switch (code) {
    case 2:
      return "YouTube rejected this video link (invalid video id).";
    case 5:
      return "YouTube player could not start on this browser.";
    case 100:
      return "This video is unavailable, private, or has been removed.";
    case 101:
    case 150:
      return "The video owner does not allow playback on other websites.";
    default:
      return `YouTube player error (code ${code}).`;
  }
};

interface YouTubeStoreValues {
  queue: YouTubeTrackType[];
  currentTrackId: string | null;
  isPlaying: boolean;
  /** Position at stateServerTime (server clock). */
  positionSeconds: number;
  stateServerTime: number;

  // Player state (per device)
  playerReady: boolean;
  playerError: string | null;
  needsUserGesture: boolean;
  isBuffering: boolean;
  localVolume: number; // 0..1, stored per device

  // Request state
  isAdding: boolean;
  notice: string | null;
}

interface YouTubeStore extends YouTubeStoreValues {
  send: (request: WSRequestType) => boolean;
  setNotice: (message: string | null) => void;
  receiveError: (message: string) => void;

  addFromInput: (url: string) => void;
  removeTrack: (trackId: string) => void;
  moveTrack: (trackId: string, direction: -1 | 1) => void;

  play: () => void;
  playTrack: (trackId: string) => void;
  pause: () => void;
  seek: (seconds: number) => void;
  next: () => void;
  prev: () => void;

  setLocalVolume: (volume: number) => void;
  enablePlayback: () => void;
  getExpectedPosition: () => number;
  getCurrentTrack: () => YouTubeTrackType | null;

  // Player event hooks (called by the YouTubePlayer component)
  handlePlayerReady: () => void;
  handlePlayerStateChange: (playerState: number) => void;
  handlePlayerError: (code: number) => void;
  reportEnded: (trackId: string) => void;
  reportError: (trackId: string, code: number) => void;

  // Server message hooks (called by the WebSocket registry)
  applyState: (state: YouTubePlaybackStateType) => void;
  handleScheduledPlay: (data: {
    trackId: string;
    videoId: string;
    positionSeconds: number;
    serverTimeToExecute: number;
  }) => void;
  handleScheduledPause: (data: { positionSeconds: number; serverTimeToExecute: number }) => void;
  handleScheduledSeek: (data: { trackId: string; positionSeconds: number; serverTimeToExecute: number }) => void;
}

export const useYouTubeStore = create<YouTubeStore>((set, get) => {
  const clearSyncTimers = () => {
    if (syncTimer) {
      clearTimeout(syncTimer);
      syncTimer = null;
    }
    if (autoplayCheckTimer) {
      clearTimeout(autoplayCheckTimer);
      autoplayCheckTimer = null;
    }
    if (reconcileTimer) {
      clearTimeout(reconcileTimer);
      reconcileTimer = null;
    }
  };

  const executeSync = (sync: PendingSync) => {
    const state = get();
    if (state.currentTrackId !== sync.track.trackId) return;
    if (!state.playerReady || !youtubePlayer.isReady) {
      pendingSync = sync;
      return;
    }
    pendingSync = null;
    lastDriftCorrectionAt = Date.now();

    youtubePlayer.setVolume(state.localVolume);

    if (loadedVideoId !== sync.track.videoId) {
      if (sync.shouldPlay) {
        youtubePlayer.loadAndPlay(sync.track.videoId, sync.positionAtTarget);
      } else {
        youtubePlayer.cueVideo(sync.track.videoId, sync.positionAtTarget);
      }
      loadedVideoId = sync.track.videoId;
    } else {
      youtubePlayer.seek(sync.positionAtTarget);
      if (sync.shouldPlay) {
        youtubePlayer.play();
      } else {
        youtubePlayer.pause();
      }
    }

    if (sync.shouldPlay) {
      // Browsers can block unmuted autoplay until the user interacts with the page.
      // If the player is not playing or buffering shortly after, ask the user to tap.
      if (autoplayCheckTimer) clearTimeout(autoplayCheckTimer);
      autoplayCheckTimer = setTimeout(() => {
        const current = get();
        if (!current.isPlaying || current.currentTrackId !== sync.track.trackId) return;
        const playerState = youtubePlayer.getState();
        if (playerState !== YT_STATE.PLAYING && playerState !== YT_STATE.BUFFERING) {
          set({ needsUserGesture: true });
        }
      }, 900);
    } else {
      set({ needsUserGesture: false });
    }
  };

  const scheduleSync = (
    track: YouTubeTrackType,
    targetServerTime: number,
    positionAtTarget: number,
    shouldPlay: boolean
  ) => {
    clearSyncTimers();
    const sync: PendingSync = { track, targetServerTime, positionAtTarget, shouldPlay };
    const waitMs = Math.max(0, targetServerTime - getServerNow());
    if (waitMs <= 5) {
      executeSync(sync);
      return;
    }
    syncTimer = setTimeout(() => {
      syncTimer = null;
      executeSync(sync);
    }, waitMs);
  };

  return {
    queue: [],
    currentTrackId: null,
    isPlaying: false,
    positionSeconds: 0,
    stateServerTime: 0,
    playerReady: false,
    playerError: null,
    needsUserGesture: false,
    isBuffering: false,
    localVolume: loadLocalVolume(),
    isAdding: false,
    notice: null,

    send: (request) => {
      const socket = useGlobalStore.getState().socket;
      if (!socket || socket.readyState !== WebSocket.OPEN) return false;
      sendWSRequest({ ws: socket, request });
      return true;
    },

    setNotice: (message) => set({ notice: message }),

    receiveError: (message) => {
      if (addTimeoutTimer) {
        clearTimeout(addTimeoutTimer);
        addTimeoutTimer = null;
      }
      set({ isAdding: false, notice: message });
      toast.error(message);
    },

    addFromInput: (url) => {
      if (get().isAdding) return;
      const parsed = parseYouTubeUrl(url);
      if (!parsed.ok) {
        get().receiveError(parsed.error);
        return;
      }

      const sent = get().send(
        parsed.kind === "playlist"
          ? { type: ClientActionEnum.enum.YT_ADD_PLAYLIST, url }
          : { type: ClientActionEnum.enum.YT_ADD_VIDEO, url }
      );
      if (!sent) {
        get().receiveError("Not connected to the room yet. Wait a moment and try again.");
        return;
      }

      set({ isAdding: true, notice: null });
      if (addTimeoutTimer) clearTimeout(addTimeoutTimer);
      addTimeoutTimer = setTimeout(() => {
        addTimeoutTimer = null;
        if (get().isAdding) {
          set({ isAdding: false, notice: "YouTube is taking too long to answer. Try again." });
        }
      }, 20000);
    },

    removeTrack: (trackId) => {
      get().send({ type: ClientActionEnum.enum.YT_REMOVE_TRACK, trackId });
    },

    moveTrack: (trackId, direction) => {
      const queue = get().queue;
      const index = queue.findIndex((track) => track.trackId === trackId);
      const swapIndex = index + direction;
      if (index < 0 || swapIndex < 0 || swapIndex >= queue.length) return;

      const reordered = [...queue];
      [reordered[index], reordered[swapIndex]] = [reordered[swapIndex], reordered[index]];
      set({ queue: reordered });
      get().send({
        type: ClientActionEnum.enum.YT_REORDER_QUEUE,
        trackIds: reordered.map((track) => track.trackId),
      });
    },

    play: () => {
      const state = get();
      if (state.queue.length === 0) {
        set({ notice: "Add a YouTube video to the queue first." });
        return;
      }
      if (state.currentTrackId) {
        state.send({ type: ClientActionEnum.enum.YT_PLAY });
      } else {
        state.send({
          type: ClientActionEnum.enum.YT_PLAY,
          trackId: state.queue[0].trackId,
          positionSeconds: 0,
        });
      }
    },

    playTrack: (trackId) => {
      get().send({ type: ClientActionEnum.enum.YT_PLAY, trackId, positionSeconds: 0 });
    },

    pause: () => {
      get().send({ type: ClientActionEnum.enum.YT_PAUSE });
    },

    seek: (seconds) => {
      const state = get();
      if (!state.currentTrackId) return;
      const position = Math.max(0, seconds);
      set({ positionSeconds: position, stateServerTime: getServerNow() });
      state.send({ type: ClientActionEnum.enum.YT_SEEK, positionSeconds: position });
    },

    next: () => {
      get().send({ type: ClientActionEnum.enum.YT_NEXT });
    },

    prev: () => {
      get().send({ type: ClientActionEnum.enum.YT_PREV });
    },

    setLocalVolume: (volume) => {
      const clamped = Math.min(1, Math.max(0, volume));
      set({ localVolume: clamped });
      try {
        window.localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
      } catch {
        // storage can be unavailable in private mode; keep the in-memory value
      }
      youtubePlayer.setVolume(clamped);
    },

    enablePlayback: () => {
      const state = get();
      set({ needsUserGesture: false, playerError: null });
      youtubePlayer.setVolume(state.localVolume);
      const current = state.getCurrentTrack();
      if (!current || !state.playerReady) return;

      const hasBaseline = state.stateServerTime > 0;
      const position = state.isPlaying && hasBaseline ? state.getExpectedPosition() : state.positionSeconds;

      if (loadedVideoId !== current.videoId) {
        if (state.isPlaying) {
          youtubePlayer.loadAndPlay(current.videoId, position);
        } else {
          youtubePlayer.cueVideo(current.videoId, position);
        }
        loadedVideoId = current.videoId;
      } else {
        youtubePlayer.seek(position);
        if (state.isPlaying) youtubePlayer.play();
      }
    },

    getExpectedPosition: () => {
      const state = get();
      if (!state.isPlaying || !state.stateServerTime) return state.positionSeconds;
      const elapsedSeconds = Math.max(0, (getServerNow() - state.stateServerTime) / 1000);
      return state.positionSeconds + elapsedSeconds;
    },

    getCurrentTrack: () => {
      const state = get();
      if (!state.currentTrackId) return null;
      return state.queue.find((track) => track.trackId === state.currentTrackId) ?? null;
    },

    // ── Player events ─────────────────────────────────────────────
    handlePlayerReady: () => {
      set({ playerReady: true, playerError: null });
      youtubePlayer.setVolume(get().localVolume);

      const overdueSync = pendingSync;
      if (overdueSync) {
        pendingSync = null;
        const waitMs = Math.max(0, overdueSync.targetServerTime - getServerNow());
        if (waitMs <= 5) {
          executeSync(overdueSync);
        } else {
          scheduleSync(
            overdueSync.track,
            overdueSync.targetServerTime,
            overdueSync.positionAtTarget,
            overdueSync.shouldPlay
          );
        }
        return;
      }

      // First load: align with whatever state we already received from the room.
      const state = get();
      const current = state.getCurrentTrack();
      if (current && state.stateServerTime > 0) {
        const targetServerTime = getServerNow() + 100;
        const positionAtTarget = state.isPlaying
          ? state.positionSeconds + Math.max(0, (targetServerTime - state.stateServerTime) / 1000)
          : state.positionSeconds;
        scheduleSync(current, targetServerTime, positionAtTarget, state.isPlaying);
      }
    },

    handlePlayerStateChange: (playerState) => {
      if (playerState === YT_STATE.BUFFERING) {
        set({ isBuffering: true });
        return;
      }

      if (playerState === YT_STATE.PLAYING) {
        const state = get();
        set({ isBuffering: false, needsUserGesture: false });
        if (state.isPlaying && state.stateServerTime > 0) {
          const now = Date.now();
          if (now - lastDriftCorrectionAt < DRIFT_COOLDOWN_MS) return;
          const expected = state.getExpectedPosition();
          const actual = youtubePlayer.getCurrentTime();
          if (Math.abs(actual - expected) > DRIFT_TOLERANCE_SECONDS) {
            lastDriftCorrectionAt = now;
            youtubePlayer.seek(expected);
          }
        }
        return;
      }

      if (playerState === YT_STATE.ENDED) {
        const state = get();
        set({ isBuffering: false });
        if (state.currentTrackId && state.isPlaying) {
          state.reportEnded(state.currentTrackId);
        }
        return;
      }

      set({ isBuffering: false });
    },

    handlePlayerError: (code) => {
      const message = playerErrorMessage(code);
      set({ playerError: message, isBuffering: false, needsUserGesture: false });
      const trackId = get().currentTrackId;
      if (trackId) {
        if (errorReportedFor === trackId) return;
        errorReportedFor = trackId;
        get().send({ type: ClientActionEnum.enum.YT_TRACK_ERROR, trackId, code });
      }
    },

    // ── Server messages ───────────────────────────────────────────
    applyState: (state) => {
      const serverNow = getServerNow();
      const previous = get();
      const current = state.currentTrackId
        ? (state.queue.find((track) => track.trackId === state.currentTrackId) ?? null)
        : null;

      const nextTrackId = current?.trackId ?? null;
      const nextPlaying = state.isPlaying && !!current;
      if (previous.currentTrackId !== nextTrackId) {
        endedReportedFor = null;
        errorReportedFor = null;
      }

      const localExpected = previous.isPlaying ? previous.getExpectedPosition() : previous.positionSeconds;
      const remoteExpected = nextPlaying
        ? Math.max(0, state.positionSeconds + Math.max(0, (serverNow - state.serverTime) / 1000))
        : state.positionSeconds;
      // Queue edits and error flags broadcast a full snapshot. Seeking on those
      // messages restarts the YouTube buffer even though playback did not change.
      const playbackUnchanged =
        previous.currentTrackId === nextTrackId &&
        previous.isPlaying === nextPlaying &&
        (nextTrackId === null || loadedVideoId === current?.videoId) &&
        Math.abs(localExpected - remoteExpected) <= DRIFT_TOLERANCE_SECONDS;

      set({
        queue: state.queue,
        currentTrackId: nextTrackId,
        isPlaying: nextPlaying,
        positionSeconds: state.positionSeconds,
        stateServerTime: state.serverTime,
        isAdding: false,
        ...(current ? {} : { playerError: null, needsUserGesture: false, isBuffering: false }),
      });

      if (addTimeoutTimer) {
        clearTimeout(addTimeoutTimer);
        addTimeoutTimer = null;
      }

      if (playbackUnchanged) return;

      if (nextPlaying) {
        set({ playerError: null });
      }

      // Play, pause, and seek also send a scheduled command right after this
      // snapshot. Wait briefly so that command can replace this reconcile and
      // the player is seeked once.
      clearSyncTimers();
      pendingSync = null;
      reconcileTimer = setTimeout(() => {
        reconcileTimer = null;
        const latest = get();
        const track = latest.getCurrentTrack();
        if (!track) {
          loadedVideoId = null;
          youtubePlayer.pause();
          return;
        }
        const targetServerTime = getServerNow() + SYNC_LEAD_MS;
        const elapsedSeconds = latest.isPlaying ? Math.max(0, (targetServerTime - latest.stateServerTime) / 1000) : 0;
        scheduleSync(track, targetServerTime, Math.max(0, latest.positionSeconds + elapsedSeconds), latest.isPlaying);
      }, STATE_RECONCILE_DELAY_MS);
    },

    handleScheduledPlay: ({ trackId, videoId, positionSeconds, serverTimeToExecute }) => {
      const previousTrackId = get().currentTrackId;
      if (previousTrackId !== trackId) {
        endedReportedFor = null;
        errorReportedFor = null;
      }

      const track: YouTubeTrackType = get().queue.find((item) => item.trackId === trackId) ?? {
        trackId,
        videoId,
        title: `YouTube video ${videoId}`,
        unavailable: false,
      };

      set({
        currentTrackId: trackId,
        isPlaying: true,
        positionSeconds,
        stateServerTime: serverTimeToExecute,
        playerError: null,
        needsUserGesture: false,
        isAdding: false,
        notice: null,
      });

      scheduleSync(track, serverTimeToExecute, positionSeconds, true);
    },

    handleScheduledPause: ({ positionSeconds, serverTimeToExecute }) => {
      set({
        isPlaying: false,
        positionSeconds,
        stateServerTime: serverTimeToExecute,
      });

      const current = get().getCurrentTrack();
      if (current) {
        scheduleSync(current, serverTimeToExecute, positionSeconds, false);
        return;
      }

      clearSyncTimers();
      const waitMs = Math.max(0, serverTimeToExecute - getServerNow());
      syncTimer = setTimeout(() => {
        syncTimer = null;
        youtubePlayer.pause();
      }, waitMs);
    },

    handleScheduledSeek: ({ trackId, positionSeconds, serverTimeToExecute }) => {
      const state = get();
      set({
        positionSeconds,
        stateServerTime: serverTimeToExecute,
      });

      const current =
        state.queue.find((track) => track.trackId === trackId) ??
        (state.currentTrackId === trackId ? state.getCurrentTrack() : null);

      if (current) {
        scheduleSync(current, serverTimeToExecute, positionSeconds, state.isPlaying);
        return;
      }

      clearSyncTimers();
      const waitMs = Math.max(0, serverTimeToExecute - getServerNow());
      syncTimer = setTimeout(() => {
        syncTimer = null;
        youtubePlayer.seek(positionSeconds);
        if (get().isPlaying) youtubePlayer.play();
      }, waitMs);
    },

    reportEnded: (trackId) => {
      if (endedReportedFor === trackId) return;
      endedReportedFor = trackId;
      const sent = get().send({ type: ClientActionEnum.enum.YT_TRACK_ENDED, trackId });
      if (!sent) endedReportedFor = null;
    },

    reportError: (trackId, code) => {
      if (errorReportedFor === trackId) return;
      errorReportedFor = trackId;
      get().send({ type: ClientActionEnum.enum.YT_TRACK_ERROR, trackId, code });
    },
  };
});
