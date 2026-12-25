import type { ExtractWSRequestFrom } from "@beatsync/shared";
import { sendUnicast } from "@/utils/responses";
import type { HandlerFunction } from "@/websocket/types";
import { requireCanMutate } from "@/websocket/middlewares";

/** Remove one track from the shared YouTube queue. Any room member can remove tracks. */
export const handleYtRemoveTrack: HandlerFunction<ExtractWSRequestFrom["YT_REMOVE_TRACK"]> = ({
  ws,
  message,
  server,
}) => {
  const { room } = requireCanMutate(ws);
  const removed = room.getYouTubeManager().removeTrack(message.trackId, server);
  if (!removed) {
    sendUnicast({ ws, message: { type: "YOUTUBE_ERROR", message: "Track not found." } });
  }
};
