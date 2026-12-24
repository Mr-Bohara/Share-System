import { z } from "zod";
import { CHAT_CONSTANTS, LOW_PASS_CONSTANTS } from "../constants";
import { AudioSourceSchema, PositionSchema } from "./basic";

// ROOM EVENTS
export const LocationSchema = z.object({
  flagEmoji: z.string(),
  flagSvgURL: z.string(),
  city: z.string(),
  country: z.string(),
  region: z.string(),
  countryCode: z.string(),
});

export const ClientActionEnum = z.enum([
  "PLAY",
  "PAUSE",
  "NTP_REQUEST",
  "START_SPATIAL_AUDIO",
  "STOP_SPATIAL_AUDIO",
  "REORDER_CLIENT",
  "SET_LISTENING_SOURCE",
  "MOVE_CLIENT",
  "SYNC", // Client joins late, requests sync
  "SET_ADMIN", // Set admin status
  "SET_PLAYBACK_CONTROLS", // Set playback controls
  "SEND_IP", // Send IP to server
  "LOAD_DEFAULT_TRACKS", // Load default tracks into empty queue
  "DELETE_AUDIO_SOURCES", // Delete audio sources from the room queue (non-default only)
  "SEARCH_MUSIC", // Search for music
  "STREAM_MUSIC", // Stream music
  "SET_GLOBAL_VOLUME", // Set global volume for all clients
  "SEND_CHAT_MESSAGE", // Send a chat message,
  "AUDIO_SOURCE_LOADED", // Audio source loaded in response to a LOAD_AUDIO_SOURCE request
  "REORDER_AUDIO_SOURCES", // Reorder audio sources in the room queue
  "SET_METRONOME", // Toggle metronome on/off for all clients
  "SET_LOW_PASS_FREQ", // Set low-pass filter cutoff frequency
  "LIVENESS_PONG", // Liveness reply to a server LIVENESS_PING
  "END_SESSION", // Host ends the room session (BeatSync Plus)
  // YouTube (BeatSync Plus)
  "YT_ADD_VIDEO", // Add one YouTube video to the shared YouTube queue
  "YT_ADD_PLAYLIST", // Import a YouTube playlist into the shared queue
  "YT_REMOVE_TRACK", // Remove a YouTube track from the queue
  "YT_REORDER_QUEUE", // Reorder YouTube tracks
  "YT_PLAY", // Start or resume YouTube playback
  "YT_PAUSE", // Pause YouTube playback
  "YT_SEEK", // Seek the current YouTube video
  "YT_NEXT", // Skip to the next YouTube track
  "YT_PREV", // Go to the previous YouTube track
  "YT_TRACK_ENDED", // Client reports the current video ended
  "YT_TRACK_ERROR", // Client reports a player error (unavailable or blocked embed)
]);

export const NTPRequestPacketSchema = z.object({
  type: z.literal(ClientActionEnum.enum.NTP_REQUEST),
  t0: z.number(), // Client send timestamp
  t1: z.number().optional(), // Server receive timestamp (will be set by the server)
  clientRTT: z.number().optional(), // Client's current RTT estimate in ms
  clientCompensationMs: z.number().optional(), // Total local compensation (outputLatency + nudge) the client subtracts from wait time
  clientNudgeMs: z.number().optional(), // Manual timing nudge set by the user (persisted per-client)
  probeGroupId: z.number(), // Coded probes (Huygens): shared ID for both probes in a pair
  probeGroupIndex: z.union([z.literal(0), z.literal(1)]), // Coded probes: 0 = first probe, 1 = second probe
});

export const PlayActionSchema = z.object({
  type: z.literal(ClientActionEnum.enum.PLAY),
  trackTimeSeconds: z.number(),
  audioSource: z.string(),
});

export const PauseActionSchema = z.object({
  type: z.literal(ClientActionEnum.enum.PAUSE),
  audioSource: z.string(),
  trackTimeSeconds: z.number(),
});

const StartSpatialAudioSchema = z.object({
  type: z.literal(ClientActionEnum.enum.START_SPATIAL_AUDIO),
});

const StopSpatialAudioSchema = z.object({
  type: z.literal(ClientActionEnum.enum.STOP_SPATIAL_AUDIO),
});

const ReorderClientSchema = z.object({
  type: z.literal(ClientActionEnum.enum.REORDER_CLIENT),
  clientId: z.string(),
});

const SetListeningSourceSchema = z.object({
  type: z.literal(ClientActionEnum.enum.SET_LISTENING_SOURCE),
  x: z.number(),
  y: z.number(),
});

const MoveClientSchema = z.object({
  type: z.literal(ClientActionEnum.enum.MOVE_CLIENT),
  clientId: z.string(),
  position: PositionSchema,
});
export type MoveClientType = z.infer<typeof MoveClientSchema>;

const ClientRequestSyncSchema = z.object({
  type: z.literal(ClientActionEnum.enum.SYNC),
});
export type ClientRequestSyncType = z.infer<typeof ClientRequestSyncSchema>;

const LoadDefaultTracksSchema = z.object({
  type: z.literal(ClientActionEnum.enum.LOAD_DEFAULT_TRACKS),
});

const DeleteAudioSourcesSchema = z.object({
  type: z.literal(ClientActionEnum.enum.DELETE_AUDIO_SOURCES),
  urls: z.array(z.string()).min(1),
});

const SetAdminSchema = z.object({
  type: z.literal(ClientActionEnum.enum.SET_ADMIN),
  clientId: z.string(), // The client to set admin status for
  isAdmin: z.boolean(), // The new admin status
});

export const PlaybackControlsPermissionsEnum = z.enum(["ADMIN_ONLY", "EVERYONE"]);
export type PlaybackControlsPermissionsType = z.infer<typeof PlaybackControlsPermissionsEnum>;

export const SetPlaybackControlsSchema = z.object({
  type: z.literal(ClientActionEnum.enum.SET_PLAYBACK_CONTROLS),
  permissions: PlaybackControlsPermissionsEnum,
});

export const SendLocationSchema = z.object({
  type: z.literal(ClientActionEnum.enum.SEND_IP),
  location: LocationSchema,
});

export const SearchMusicSchema = z.object({
  type: z.literal(ClientActionEnum.enum.SEARCH_MUSIC),
  query: z.string(),
  offset: z.number().min(0).default(0).optional(),
});

export const StreamMusicSchema = z.object({
  type: z.literal(ClientActionEnum.enum.STREAM_MUSIC),
  trackId: z.number(),
  trackName: z.string().optional(),
});

export const SetGlobalVolumeSchema = z.object({
  type: z.literal(ClientActionEnum.enum.SET_GLOBAL_VOLUME),
  volume: z.number().min(0).max(1), // 0-1 range
});

export const SendChatMessageSchema = z.object({
  type: z.literal(ClientActionEnum.enum.SEND_CHAT_MESSAGE),
  text: z.string().max(CHAT_CONSTANTS.MAX_MESSAGE_LENGTH),
});

export const AudioSourceLoadedSchema = z.object({
  type: z.literal(ClientActionEnum.enum.AUDIO_SOURCE_LOADED),
  source: AudioSourceSchema,
});

export const ReorderAudioSourcesSchema = z.object({
  type: z.literal(ClientActionEnum.enum.REORDER_AUDIO_SOURCES),
  reorderedAudioSources: z.array(AudioSourceSchema).min(1),
});

export const SetMetronomeSchema = z.object({
  type: z.literal(ClientActionEnum.enum.SET_METRONOME),
  enabled: z.boolean(),
});

export const SetLowPassFreqSchema = z.object({
  type: z.literal(ClientActionEnum.enum.SET_LOW_PASS_FREQ),
  freq: z.number().min(LOW_PASS_CONSTANTS.MIN_FREQ).max(LOW_PASS_CONSTANTS.MAX_FREQ),
});

export const LivenessPongSchema = z.object({
  type: z.literal(ClientActionEnum.enum.LIVENESS_PONG),
});

// ── YouTube (BeatSync Plus) ───────────────────────────────────────
export const YtAddVideoSchema = z.object({
  type: z.literal(ClientActionEnum.enum.YT_ADD_VIDEO),
  url: z.string().min(1).max(2048),
});
export type YtAddVideoType = z.infer<typeof YtAddVideoSchema>;

export const YtAddPlaylistSchema = z.object({
  type: z.literal(ClientActionEnum.enum.YT_ADD_PLAYLIST),
  url: z.string().min(1).max(2048),
});
export type YtAddPlaylistType = z.infer<typeof YtAddPlaylistSchema>;

export const YtRemoveTrackSchema = z.object({
  type: z.literal(ClientActionEnum.enum.YT_REMOVE_TRACK),
  trackId: z.string().min(1),
});
export type YtRemoveTrackType = z.infer<typeof YtRemoveTrackSchema>;

export const YtReorderQueueSchema = z.object({
  type: z.literal(ClientActionEnum.enum.YT_REORDER_QUEUE),
  trackIds: z.array(z.string().min(1)).min(1),
});
export type YtReorderQueueType = z.infer<typeof YtReorderQueueSchema>;

export const YtPlaySchema = z.object({
  type: z.literal(ClientActionEnum.enum.YT_PLAY),
  trackId: z.string().min(1).optional(),
  positionSeconds: z.number().nonnegative().optional(),
});
export type YtPlayType = z.infer<typeof YtPlaySchema>;

export const YtPauseSchema = z.object({
  type: z.literal(ClientActionEnum.enum.YT_PAUSE),
  positionSeconds: z.number().nonnegative().optional(),
});
export type YtPauseType = z.infer<typeof YtPauseSchema>;

export const YtSeekSchema = z.object({
  type: z.literal(ClientActionEnum.enum.YT_SEEK),
  positionSeconds: z.number().nonnegative(),
});
export type YtSeekType = z.infer<typeof YtSeekSchema>;

export const YtNextSchema = z.object({
  type: z.literal(ClientActionEnum.enum.YT_NEXT),
});
export type YtNextType = z.infer<typeof YtNextSchema>;

export const YtPrevSchema = z.object({
  type: z.literal(ClientActionEnum.enum.YT_PREV),
});
export type YtPrevType = z.infer<typeof YtPrevSchema>;

export const YtTrackEndedSchema = z.object({
  type: z.literal(ClientActionEnum.enum.YT_TRACK_ENDED),
  trackId: z.string().min(1),
});
export type YtTrackEndedType = z.infer<typeof YtTrackEndedSchema>;

export const EndSessionSchema = z.object({
  type: z.literal(ClientActionEnum.enum.END_SESSION),
});
export type EndSessionType = z.infer<typeof EndSessionSchema>;

export const YtTrackErrorSchema = z.object({
  type: z.literal(ClientActionEnum.enum.YT_TRACK_ERROR),
  trackId: z.string().min(1),
  code: z.number(),
});
export type YtTrackErrorType = z.infer<typeof YtTrackErrorSchema>;

export const WSRequestSchema = z.discriminatedUnion("type", [
  PlayActionSchema,
  PauseActionSchema,
  NTPRequestPacketSchema,
  StartSpatialAudioSchema,
  StopSpatialAudioSchema,
  ReorderClientSchema,
  SetListeningSourceSchema,
  MoveClientSchema,
  ClientRequestSyncSchema,
  SetAdminSchema,
  SetPlaybackControlsSchema,
  SendLocationSchema,
  LoadDefaultTracksSchema,
  DeleteAudioSourcesSchema,
  SearchMusicSchema,
  StreamMusicSchema,
  SetGlobalVolumeSchema,
  SendChatMessageSchema,
  AudioSourceLoadedSchema,
  ReorderAudioSourcesSchema,
  SetMetronomeSchema,
  SetLowPassFreqSchema,
  LivenessPongSchema,
  YtAddVideoSchema,
  YtAddPlaylistSchema,
  YtRemoveTrackSchema,
  YtReorderQueueSchema,
  YtPlaySchema,
  YtPauseSchema,
  YtSeekSchema,
  YtNextSchema,
  YtPrevSchema,
  YtTrackEndedSchema,
  YtTrackErrorSchema,
  EndSessionSchema,
]);
export type WSRequestType = z.infer<typeof WSRequestSchema>;
export type PlayActionType = z.infer<typeof PlayActionSchema>;
export type PauseActionType = z.infer<typeof PauseActionSchema>;
export type ReorderClientType = z.infer<typeof ReorderClientSchema>;
export type SetListeningSourceType = z.infer<typeof SetListeningSourceSchema>;
export type ReorderAudioSourcesType = z.infer<typeof ReorderAudioSourcesSchema>;

// Mapped type to access request types by their type field
export type ExtractWSRequestFrom = {
  [K in WSRequestType["type"]]: Extract<WSRequestType, { type: K }>;
};
