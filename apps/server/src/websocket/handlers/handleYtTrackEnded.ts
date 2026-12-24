import type { ExtractWSRequestFrom } from "@beatsync/shared";
import type { HandlerFunction } from "@/websocket/types";
import { requireRoom } from "@/websocket/middlewares";

/**
 * A client reports that the current video ended.
 * The server advances once; duplicate reports for the same track are ignored.
 */
export const handleYtTrackEnded: HandlerFunction<ExtractWSRequestFrom["YT_TRACK_ENDED"]> = ({
  ws,
  message,
  server,
}) => {
  const { room } = requireRoom(ws);
  room.getYouTubeManager().handleEnded(message.trackId, room, server);
};
