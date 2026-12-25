import type { ExtractWSRequestFrom } from "@beatsync/shared";
import { parseYouTubeUrl } from "@beatsync/shared";
import { sendUnicast } from "@/utils/responses";
import type { HandlerFunction } from "@/websocket/types";
import { requireCanMutate } from "@/websocket/middlewares";
import { addPlaylistToRoom } from "@/youtube/addPlaylist";
import { fetchVideoMetadata } from "@/youtube/metadata";

const sendError = (ws: Parameters<typeof sendUnicast>[0]["ws"], message: string) =>
  sendUnicast({ ws, message: { type: "YOUTUBE_ERROR", message } });

/**
 * Add one YouTube video (watch, youtu.be, Shorts, Music, embed) to the shared queue.
 * A playlist URL pasted here imports the playlist instead.
 * The oEmbed lookup also rejects unavailable or non-embeddable videos early.
 */
export const handleYtAddVideo: HandlerFunction<ExtractWSRequestFrom["YT_ADD_VIDEO"]> = async ({
  ws,
  message,
  server,
}) => {
  const { room } = requireCanMutate(ws);
  const parsed = parseYouTubeUrl(message.url);

  if (!parsed.ok) {
    sendError(ws, parsed.error);
    return;
  }

  if (parsed.kind === "playlist") {
    await addPlaylistToRoom({ ws, server, playlistId: parsed.playlistId });
    return;
  }

  const youtube = room.getYouTubeManager();
  if (youtube.hasVideo(parsed.videoId)) {
    sendError(ws, "This video is already in the queue.");
    return;
  }

  const metadata = await fetchVideoMetadata(parsed.videoId);
  if (!metadata.ok) {
    sendError(ws, metadata.error);
    return;
  }

  const { added } = youtube.addTracks(ws.data.username, [metadata.data], server);
  if (added === 0) {
    sendError(ws, "This video is already in the queue.");
  }
};
