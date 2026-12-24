import { globalManager } from "@/managers";
import { sendUnicast } from "@/utils/responses";
import type { BunServer, WSData } from "@/utils/websocket";
import { fetchPlaylistVideos } from "@/youtube/metadata";
import type { ServerWebSocket } from "bun";

/**
 * Expand a playlist with YouTube Data API v3 and add its videos to the room queue.
 * Errors are reported to the requesting client with a YOUTUBE_ERROR message.
 */
export async function addPlaylistToRoom({
  ws,
  server,
  playlistId,
}: {
  ws: ServerWebSocket<WSData>;
  server: BunServer;
  playlistId: string;
}): Promise<void> {
  const room = globalManager.getRoom(ws.data.roomId);
  if (!room) {
    sendUnicast({ ws, message: { type: "YOUTUBE_ERROR", message: "Room not found." } });
    return;
  }

  const result = await fetchPlaylistVideos(playlistId);
  if (!result.ok) {
    sendUnicast({ ws, message: { type: "YOUTUBE_ERROR", message: result.error } });
    return;
  }

  const youtube = room.getYouTubeManager();
  const { added } = youtube.addTracks(ws.data.username, result.data, server);

  if (added === 0) {
    sendUnicast({
      ws,
      message: { type: "YOUTUBE_ERROR", message: "All videos from this playlist are already in the queue." },
    });
  }
}
