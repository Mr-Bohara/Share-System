import type { ExtractWSRequestFrom } from "@beatsync/shared";
import { globalManager } from "@/managers";
import { requireRoomAdmin } from "@/websocket/middlewares";
import type { HandlerFunction } from "@/websocket/types";

/**
 * Host ends the room session. Only the room host (admin) can do this.
 * All members are notified, sockets are closed, and room data is removed
 * from server memory immediately.
 */
export const handleEndSession: HandlerFunction<ExtractWSRequestFrom["END_SESSION"]> = async ({ ws, server }) => {
  requireRoomAdmin(ws);
  await globalManager.endRoom(ws.data.roomId, "host", server, "The room was closed for everyone. Its queue, messages, and playback state were removed from memory.");
};
