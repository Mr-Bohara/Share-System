import { z } from "zod";

/**
 * One item in the shared YouTube queue.
 * trackId is a per-room unique id; videoId is the 11-character YouTube id.
 */
export const YouTubeTrackSchema = z.object({
  trackId: z.string(),
  videoId: z.string(),
  title: z.string(),
  author: z.string().optional(),
  thumbnailUrl: z.string().optional(),
  sourceUrl: z.string().optional(),
  addedBy: z.string().optional(),
  unavailable: z.boolean().default(false),
});
export type YouTubeTrackType = z.infer<typeof YouTubeTrackSchema>;

/**
 * Full server-authoritative YouTube playback snapshot.
 * positionSeconds is the playback position at serverTime (epoch ms).
 */
export const YouTubePlaybackStateSchema = z.object({
  queue: z.array(YouTubeTrackSchema),
  currentTrackId: z.string().nullable(),
  isPlaying: z.boolean(),
  positionSeconds: z.number().nonnegative(),
  serverTime: z.number(),
});
export type YouTubePlaybackStateType = z.infer<typeof YouTubePlaybackStateSchema>;
