import { describe, expect, it } from "bun:test";
import { epochNow, parseYouTubeUrl } from "@beatsync/shared";
import { YouTubeManager, type RoomScheduler } from "@/managers/YouTubeManager";
import type { BunServer } from "@/utils/websocket";

const SCHEDULE_DELAY_MS = 500;
const scheduler: RoomScheduler = {
  getScheduledExecutionTime: () => epochNow() + SCHEDULE_DELAY_MS,
};

const createFakeServer = () => {
  const messages: Array<Record<string, unknown>> = [];
  const server = {
    publish: (_topic: string, data: string) => {
      messages.push(JSON.parse(data));
    },
  } as unknown as BunServer;
  return { server, messages };
};

const addSampleTracks = (manager: YouTubeManager, server: BunServer) =>
  manager.addTracks(
    "Alice",
    [
      { videoId: "dQw4w9WgXcQ", title: "First video" },
      { videoId: "jNQXAC9IVRw", title: "Second video" },
      { videoId: "aqz-KE-bpKQ", title: "Third video" },
    ],
    server
  );

describe("parseYouTubeUrl", () => {
  it("accepts watch, youtu.be, Shorts, Music, embed and live links", () => {
    const cases: Array<[string, string, boolean?]> = [
      ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "dQw4w9WgXcQ"],
      ["https://youtu.be/dQw4w9WgXcQ", "dQw4w9WgXcQ"],
      ["https://www.youtube.com/shorts/jNQXAC9IVRw", "jNQXAC9IVRw", true],
      ["https://music.youtube.com/watch?v=aqz-KE-bpKQ", "aqz-KE-bpKQ"],
      ["https://www.youtube.com/embed/M7lc1UVf-VE", "M7lc1UVf-VE"],
      ["https://www.youtube.com/live/M7lc1UVf-VE", "M7lc1UVf-VE"],
      ["youtube.com/watch?v=dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ];

    for (const [url, videoId, isShort] of cases) {
      const parsed = parseYouTubeUrl(url);
      expect(parsed.ok).toBe(true);
      if (!parsed.ok) continue;
      expect(parsed.kind).toBe("video");
      if (parsed.kind === "video") {
        expect(parsed.videoId).toBe(videoId);
        if (isShort !== undefined) expect(parsed.isShort).toBe(isShort);
      }
    }
  });

  it("extracts playlist ids and keeps the playlist id on watch URLs", () => {
    const playlist = parseYouTubeUrl("https://www.youtube.com/playlist?list=PL1234567890abcdef");
    expect(playlist.ok).toBe(true);
    if (playlist.ok && playlist.kind === "playlist") {
      expect(playlist.playlistId).toBe("PL1234567890abcdef");
    }

    const watchWithList = parseYouTubeUrl(
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL1234567890abcdef"
    );
    expect(watchWithList.ok).toBe(true);
    if (watchWithList.ok && watchWithList.kind === "video") {
      expect(watchWithList.playlistId).toBe("PL1234567890abcdef");
    }
  });

  it("rejects non-YouTube links, bad schemes and broken ids", () => {
    const invalid = [
      "",
      "not a url",
      "https://example.com/watch?v=dQw4w9WgXcQ",
      "https://evil-youtube.com/watch?v=dQw4w9WgXcQ",
      "javascript:alert(1)",
      "https://www.youtube.com/watch?v=short",
      "https://www.youtube.com/watch",
      "https://youtu.be/",
      "https://www.youtube.com/playlist",
      "https://www.youtube.com/channel/UC1234567890",
    ];
    for (const url of invalid) {
      expect(parseYouTubeUrl(url).ok).toBe(false);
    }
  });
});

describe("YouTubeManager", () => {
  it("adds tracks, skips duplicates and broadcasts state", () => {
    const { server, messages } = createFakeServer();
    const manager = new YouTubeManager("room-1");

    const first = addSampleTracks(manager, server);
    expect(first.added).toBe(3);
    expect(first.skippedDuplicates).toBe(0);

    const second = manager.addTracks("Bob", [{ videoId: "dQw4w9WgXcQ", title: "First video" }], server);
    expect(second.added).toBe(0);
    expect(second.skippedDuplicates).toBe(1);

    const states = messages.filter((m) => (m.event as { type?: string } | undefined)?.type === "YOUTUBE_STATE");
    expect(states.length).toBe(1);
    expect(manager.getSnapshot().queue.length).toBe(3);
  });

  it("schedules play with the predicted position at execution time", () => {
    const { server, messages } = createFakeServer();
    const manager = new YouTubeManager("room-1");
    addSampleTracks(manager, server);
    messages.length = 0;

    const ok = manager.play(scheduler, server, {});
    expect(ok).toBe(true);

    const scheduled = messages.find((m) => m.type === "SCHEDULED_ACTION");
    expect(scheduled).toBeDefined();
    const action = scheduled?.scheduledAction as { type: string; videoId: string; positionSeconds: number };
    expect(action.type).toBe("YOUTUBE_PLAY");
    expect(action.videoId).toBe("dQw4w9WgXcQ");
    expect(action.positionSeconds).toBeCloseTo(SCHEDULE_DELAY_MS / 1000, 3);

    const snapshot = manager.getSnapshot();
    expect(snapshot.isPlaying).toBe(true);
    expect(snapshot.currentTrackId).toBe(snapshot.queue[0].trackId);
  });

  it("pauses, seeks and resumes with synchronized targets", () => {
    const { server, messages } = createFakeServer();
    const manager = new YouTubeManager("room-1");
    addSampleTracks(manager, server);
    manager.play(scheduler, server, {});
    messages.length = 0;

    expect(manager.pause(scheduler, server)).toBe(true);
    const pauseAction = messages.find((m) => m.type === "SCHEDULED_ACTION")?.scheduledAction as {
      type: string;
      positionSeconds: number;
    };
    expect(pauseAction.type).toBe("YOUTUBE_PAUSE");
    expect(manager.getSnapshot().isPlaying).toBe(false);

    messages.length = 0;
    expect(manager.seek(scheduler, server, 42)).toBe(true);
    const seekAction = messages.find((m) => m.type === "SCHEDULED_ACTION")?.scheduledAction as {
      type: string;
      positionSeconds: number;
    };
    expect(seekAction.type).toBe("YOUTUBE_SEEK");
    expect(seekAction.positionSeconds).toBeCloseTo(42, 5); // paused: no delay added
    expect(manager.getSnapshot().positionSeconds).toBeCloseTo(42, 5);

    messages.length = 0;
    expect(manager.play(scheduler, server, {})).toBe(true);
    const resumeAction = messages.find((m) => m.type === "SCHEDULED_ACTION")?.scheduledAction as {
      type: string;
      positionSeconds: number;
    };
    expect(resumeAction.type).toBe("YOUTUBE_PLAY");
    expect(resumeAction.positionSeconds).toBeCloseTo(42 + SCHEDULE_DELAY_MS / 1000, 2);
  });

  it("seeks while playing by adding the schedule delay", () => {
    const { server, messages } = createFakeServer();
    const manager = new YouTubeManager("room-1");
    addSampleTracks(manager, server);
    manager.play(scheduler, server, {});
    messages.length = 0;

    expect(manager.seek(scheduler, server, 10)).toBe(true);
    const action = messages.find((m) => m.type === "SCHEDULED_ACTION")?.scheduledAction as {
      type: string;
      positionSeconds: number;
    };
    expect(action.type).toBe("YOUTUBE_SEEK");
    expect(action.positionSeconds).toBeCloseTo(10 + SCHEDULE_DELAY_MS / 1000, 3);
  });

  it("skips next and previous, wraps, and stops at the end when a track ends", () => {
    const { server, messages } = createFakeServer();
    const manager = new YouTubeManager("room-1");
    addSampleTracks(manager, server);
    const queue = manager.getSnapshot().queue;

    manager.play(scheduler, server, {});
    expect(manager.next(scheduler, server)).toBe(true);
    expect(manager.getSnapshot().currentTrackId).toBe(queue[1].trackId);
    expect(manager.prev(scheduler, server)).toBe(true);
    expect(manager.getSnapshot().currentTrackId).toBe(queue[0].trackId);
    expect(manager.prev(scheduler, server)).toBe(true);
    expect(manager.getSnapshot().currentTrackId).toBe(queue[2].trackId);

    // Jump back to first track, then let it end: should advance once to the second track.
    manager.play(scheduler, server, { trackId: queue[0].trackId, positionSeconds: 0 });
    messages.length = 0;
    manager.handleEnded(queue[0].trackId, scheduler, server);
    expect(manager.getSnapshot().currentTrackId).toBe(queue[1].trackId);

    // A stale end report for the previous track must be ignored.
    const countAfterFirstEnd = messages.length;
    manager.handleEnded(queue[0].trackId, scheduler, server);
    expect(messages.length).toBe(countAfterFirstEnd);

    // End the remaining tracks: the last one stops playback instead of wrapping.
    manager.handleEnded(queue[1].trackId, scheduler, server);
    manager.handleEnded(queue[2].trackId, scheduler, server);
    const finalState = manager.getSnapshot();
    expect(finalState.currentTrackId).toBe(queue[2].trackId);
    expect(finalState.isPlaying).toBe(false);
  });

  it("reorders, removes tracks, and keeps the current track stable", () => {
    const { server, messages } = createFakeServer();
    const manager = new YouTubeManager("room-1");
    addSampleTracks(manager, server);
    const queue = manager.getSnapshot().queue;

    manager.play(scheduler, server, {});
    expect(manager.reorder([queue[2].trackId, queue[0].trackId, queue[1].trackId], server)).toBe(true);
    expect(manager.getSnapshot().queue.map((t) => t.trackId)).toEqual([
      queue[2].trackId,
      queue[0].trackId,
      queue[1].trackId,
    ]);

    // Removing a non-current track does not stop playback.
    expect(manager.removeTrack(queue[2].trackId, server)).toBe(true);
    let state = manager.getSnapshot();
    expect(state.currentTrackId).toBe(queue[0].trackId);
    expect(state.isPlaying).toBe(true);
    expect(state.queue.length).toBe(2);

    // Removing the current track stops playback and picks the next track.
    messages.length = 0;
    expect(manager.removeTrack(queue[0].trackId, server)).toBe(true);
    state = manager.getSnapshot();
    expect(state.isPlaying).toBe(false);
    expect(state.currentTrackId).toBe(queue[1].trackId);
    expect(manager.removeTrack("missing", server)).toBe(false);
  });

  it("marks reported errors as unavailable and restores from backup", () => {
    const { server, messages } = createFakeServer();
    const manager = new YouTubeManager("room-1");
    addSampleTracks(manager, server);
    const trackId = manager.getSnapshot().queue[1].trackId;

    manager.reportTrackError(trackId, server);
    expect(manager.getSnapshot().queue[1].unavailable).toBe(true);

    messages.length = 0;
    manager.reportTrackError(trackId, server);
    expect(messages.length).toBe(0); // no duplicate state broadcast

    manager.play(scheduler, server, { trackId, positionSeconds: 5 });
    const backup = manager.createBackup();
    const restored = new YouTubeManager("room-2");
    restored.restoreBackup(backup);
    const restoredState = restored.getSnapshot();
    expect(restoredState.queue.length).toBe(3);
    expect(restoredState.currentTrackId).toBe(trackId);
    expect(restoredState.isPlaying).toBe(true);
    expect(restoredState.queue[1].unavailable).toBe(true);
  });
});
