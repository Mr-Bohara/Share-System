import type { ExtractWSRequestFrom } from "@beatsync/shared";
import { sendUnicast } from "@/utils/responses";
import type { HandlerFunction } from "@/websocket/types";
import { requireCanMutate } from "@/websocket/middlewares";

/** Go to the previous YouTube track (wraps to the end of the queue). */
export const handleYtPrev: HandlerFunction<ExtractWSRequestFrom["YT_PREV"]> = ({ ws, server }) => {
  const { room } = requireCanMutate(ws);
  const ok = room.getYouTubeManager().prev(room, server);
  if (!ok) {
    sendUnicast({ ws, message: { type: "YOUTUBE_ERROR", message: "The YouTube queue is empty." } });
  }
};
