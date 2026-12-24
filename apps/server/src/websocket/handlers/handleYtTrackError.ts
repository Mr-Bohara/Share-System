import type { ExtractWSRequestFrom } from "@beatsync/shared";
import type { HandlerFunction } from "@/websocket/types";
import { requireRoom } from "@/websocket/middlewares";

/**
 * A client player reported an error (unavailable video, embedding blocked, ...).
 * Mark the track unavailable so every member sees the same state.
 */
export const handleYtTrackError: HandlerFunction<ExtractWSRequestFrom["YT_TRACK_ERROR"]> = ({
  ws,
  message,
  server,
}) => {
  const { room } = requireRoom(ws);
  console.log(`[YouTube] Client ${ws.data.username} reported player error ${message.code} for ${message.trackId}`);
  room.getYouTubeManager().reportTrackError(message.trackId, server);
};
