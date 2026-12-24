import type { ExtractWSRequestFrom } from "@beatsync/shared";
import { sendUnicast } from "@/utils/responses";
import type { HandlerFunction } from "@/websocket/types";
import { requireCanMutate } from "@/websocket/middlewares";

/** Pause YouTube playback for all room members at the same server time. */
export const handleYtPause: HandlerFunction<ExtractWSRequestFrom["YT_PAUSE"]> = ({
  ws,
  message,
  server,
}) => {
  const { room } = requireCanMutate(ws);
  const ok = room.getYouTubeManager().pause(room, server, message.positionSeconds);
  if (!ok) {
    sendUnicast({ ws, message: { type: "YOUTUBE_ERROR", message: "No YouTube video is selected." } });
  }
};
