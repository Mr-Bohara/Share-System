import type { ExtractWSRequestFrom } from "@beatsync/shared";
import { sendUnicast } from "@/utils/responses";
import type { HandlerFunction } from "@/websocket/types";
import { requireCanMutate } from "@/websocket/middlewares";

/**
 * Start or resume YouTube playback on the server clock.
 * Host (admin) only, unless the room allows everyone to control playback.
 */
export const handleYtPlay: HandlerFunction<ExtractWSRequestFrom["YT_PLAY"]> = ({ ws, message, server }) => {
  const { room } = requireCanMutate(ws);
  const ok = room.getYouTubeManager().play(room, server, {
    trackId: message.trackId,
    positionSeconds: message.positionSeconds,
  });
  if (!ok) {
    sendUnicast({
      ws,
      message: { type: "YOUTUBE_ERROR", message: "Cannot play: the YouTube queue is empty or the track was removed." },
    });
  }
};
