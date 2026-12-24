import type { ExtractWSRequestFrom } from "@beatsync/shared";
import { sendUnicast } from "@/utils/responses";
import type { HandlerFunction } from "@/websocket/types";
import { requireCanMutate } from "@/websocket/middlewares";

/** Seek the current YouTube video for all room members at the same server time. */
export const handleYtSeek: HandlerFunction<ExtractWSRequestFrom["YT_SEEK"]> = ({ ws, message, server }) => {
  const { room } = requireCanMutate(ws);
  const ok = room.getYouTubeManager().seek(room, server, message.positionSeconds);
  if (!ok) {
    sendUnicast({ ws, message: { type: "YOUTUBE_ERROR", message: "No YouTube video is selected." } });
  }
};
