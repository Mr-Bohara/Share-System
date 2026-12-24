import type { ExtractWSRequestFrom } from "@beatsync/shared";
import { sendUnicast } from "@/utils/responses";
import type { HandlerFunction } from "@/websocket/types";
import { requireCanMutate } from "@/websocket/middlewares";

/** Skip to the next YouTube track (wraps at the end of the queue). */
export const handleYtNext: HandlerFunction<ExtractWSRequestFrom["YT_NEXT"]> = ({ ws, server }) => {
  const { room } = requireCanMutate(ws);
  const ok = room.getYouTubeManager().next(room, server);
  if (!ok) {
    sendUnicast({ ws, message: { type: "YOUTUBE_ERROR", message: "The YouTube queue is empty." } });
  }
};
