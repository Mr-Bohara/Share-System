import type { ExtractWSRequestFrom } from "@beatsync/shared";
import type { HandlerFunction } from "@/websocket/types";
import { requireCanMutate } from "@/websocket/middlewares";

/** Reorder the shared YouTube queue. Any room member can reorder tracks. */
export const handleYtReorderQueue: HandlerFunction<ExtractWSRequestFrom["YT_REORDER_QUEUE"]> = ({
  ws,
  message,
  server,
}) => {
  const { room } = requireCanMutate(ws);
  room.getYouTubeManager().reorder(message.trackIds, server);
};
