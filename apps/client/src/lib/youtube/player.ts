/**
 * Thin wrapper around the official YouTube IFrame Player API.
 * Loads the API script once and exposes simple control methods.
 */

export interface YTPlayerLike {
  playVideo(): void;
  pauseVideo(): void;
  loadVideoById(options: { videoId: string; startSeconds?: number }): void;
  cueVideoById(options: { videoId: string; startSeconds?: number }): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setVolume(volume: number): void;
  getVolume(): number;
  mute(): void;
  unMute(): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  destroy(): void;
}

interface YTPlayerOptions {
  width?: string;
  height?: string;
  videoId?: string;
  playerVars?: Record<string, string | number>;
  events?: {
    onReady?: () => void;
    onStateChange?: (event: { data: number }) => void;
    onError?: (event: { data: number }) => void;
  };
}

interface YTNamespace {
  Player: new (element: string | HTMLElement, options: YTPlayerOptions) => YTPlayerLike;
  PlayerState: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export const YT_STATE = {
  UNSTARTED: -1,
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
  BUFFERING: 3,
  CUED: 5,
} as const;

const API_SCRIPT_ID = "youtube-iframe-api";
const API_URL = "https://www.youtube.com/iframe_api";

let apiPromise: Promise<YTNamespace> | null = null;

/** Load https://www.youtube.com/iframe_api once. */
export const loadYouTubeIframeApi = (): Promise<YTNamespace> => {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("YouTube IFrame API needs a browser."));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (apiPromise) return apiPromise;

  apiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const timeout = setTimeout(() => {
      apiPromise = null;
      reject(new Error("YouTube IFrame API did not load. Check your internet connection or content blocker."));
    }, 15000);

    const previousCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previousCallback?.();
      clearTimeout(timeout);
      if (window.YT?.Player) {
        resolve(window.YT);
      } else {
        reject(new Error("YouTube IFrame API loaded without a Player."));
      }
    };

    if (!document.getElementById(API_SCRIPT_ID)) {
      const script = document.createElement("script");
      script.id = API_SCRIPT_ID;
      script.src = API_URL;
      script.async = true;
      script.onerror = () => {
        clearTimeout(timeout);
        apiPromise = null;
        reject(new Error("Could not download the YouTube IFrame API script."));
      };
      document.head.appendChild(script);
    }
  });

  return apiPromise;
};

export interface YouTubePlayerHandlers {
  onReady: () => void;
  onStateChange: (state: number) => void;
  onError: (code: number) => void;
}

export class YouTubePlayerController {
  private player: YTPlayerLike | null = null;
  private ready = false;
  private initPromise: Promise<void> | null = null;
  private handlers: YouTubePlayerHandlers | null = null;

  get isReady(): boolean {
    return this.ready;
  }

  /** Create the IFrame player inside the given element id. Safe to call more than once. */
  init(containerId: string, handlers: YouTubePlayerHandlers): Promise<void> {
    this.handlers = handlers;
    if (this.ready && this.player) return Promise.resolve();
    if (this.initPromise) return this.initPromise;

    this.initPromise = loadYouTubeIframeApi()
      .then(
        (YT) =>
          new Promise<void>((resolve, reject) => {
            if (!document.getElementById(containerId)) {
              reject(new Error("YouTube player container not found."));
              return;
            }
            let readyResolved = false;
            this.player = new YT.Player(containerId, {
              width: "100%",
              height: "100%",
              playerVars: {
                autoplay: 0,
                controls: 0,
                disablekb: 1,
                enablejsapi: 1,
                playsinline: 1,
                modestbranding: 1,
                rel: 0,
                iv_load_policy: 3,
                fs: 0,
                origin: window.location.origin,
              },
              events: {
                onReady: () => {
                  this.ready = true;
                  if (!readyResolved) {
                    readyResolved = true;
                    resolve();
                  }
                  this.handlers?.onReady();
                },
                onStateChange: (event) => {
                  this.handlers?.onStateChange(event.data);
                },
                onError: (event) => {
                  this.handlers?.onError(event.data);
                },
              },
            });
          })
      )
      .catch((error) => {
        this.initPromise = null;
        throw error;
      });

    return this.initPromise;
  }

  private withPlayer(fn: (player: YTPlayerLike) => void): boolean {
    if (!this.ready || !this.player) return false;
    try {
      fn(this.player);
      return true;
    } catch (error) {
      console.warn("[YouTube] Player command failed:", error);
      return false;
    }
  }

  cueVideo(videoId: string, startSeconds = 0): boolean {
    return this.withPlayer((p) => p.cueVideoById({ videoId, startSeconds: Math.max(0, startSeconds) }));
  }

  loadAndPlay(videoId: string, startSeconds = 0): boolean {
    return this.withPlayer((p) => p.loadVideoById({ videoId, startSeconds: Math.max(0, startSeconds) }));
  }

  play(): boolean {
    return this.withPlayer((p) => p.playVideo());
  }

  pause(): boolean {
    return this.withPlayer((p) => p.pauseVideo());
  }

  seek(seconds: number): boolean {
    return this.withPlayer((p) => p.seekTo(Math.max(0, seconds), true));
  }

  setVolume(volume0To1: number): boolean {
    const percent = Math.round(Math.min(1, Math.max(0, volume0To1)) * 100);
    return this.withPlayer((p) => {
      p.unMute();
      p.setVolume(percent);
    });
  }

  getCurrentTime(): number {
    if (!this.ready || !this.player) return 0;
    try {
      const time = this.player.getCurrentTime();
      return Number.isFinite(time) ? time : 0;
    } catch {
      return 0;
    }
  }

  getDuration(): number {
    if (!this.ready || !this.player) return 0;
    try {
      const duration = this.player.getDuration();
      return Number.isFinite(duration) ? duration : 0;
    } catch {
      return 0;
    }
  }

  getState(): number {
    if (!this.ready || !this.player) return YT_STATE.UNSTARTED;
    try {
      return this.player.getPlayerState();
    } catch {
      return YT_STATE.UNSTARTED;
    }
  }

  destroy(): void {
    if (this.player && this.ready) {
      try {
        this.player.destroy();
      } catch {
        // ignore
      }
    }
    this.player = null;
    this.ready = false;
    this.initPromise = null;
  }
}

/** One player per browser tab. */
export const youtubePlayer = new YouTubePlayerController();
