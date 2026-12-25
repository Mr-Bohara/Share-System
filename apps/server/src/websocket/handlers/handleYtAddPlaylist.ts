import type { ExtractWSRequestFrom } from "@beatsync/shared";
import { parseYouTubeUrl } from "@beatsync/shared";
import { sendUnicast } from "@/utils/responses";
import type { HandlerFunction } from "@/websocket/types";
import { requireCanMutate } from "@/websocket/middlewares";
import { addPlaylistToRoom } from "@/youtube/addPlaylist";

/**
 * Import a YouTube playlist into the shared queue.
 * Needs YOUTUBE_API_KEY on the server; errors are sent back to the requester.
 */
export const handleYtAddPlaylist: HandlerFunction<ExtractWSRequestFrom["YT_ADD_PLAYLIST"]> = async ({
  ws,
  message,
  server,
}) => {
  requireCanMutate(ws);
  const parsed = parseYouTubeUrl(message.url);

  if (!parsed.ok) {
    sendUnicast({ ws, message: { type: "YOUTUBE_ERROR", message: parsed.error } });
    return;
  }

  const playlistId = parsed.playlistId;
  if (!playlistId) {
    sendUnicast({
      ws,
      message: { type: "YOUTUBE_ERROR", message: "This link does not contain a playlist id." },
    });
    return;
  }

  await addPlaylistToRoom({ ws, server, playlistId });
};
