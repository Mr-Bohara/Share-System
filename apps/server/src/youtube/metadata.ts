import { getYouTubeThumbnailUrl, getYouTubeWatchUrl, isValidYouTubeVideoId } from "@beatsync/shared";

const OEMBED_TIMEOUT_MS = 8000;
const DATA_API_TIMEOUT_MS = 10000;
const PLAYLIST_MAX_ITEMS = 100;

export interface YouTubeVideoMetadata {
  videoId: string;
  title: string;
  author?: string;
  thumbnailUrl: string;
  sourceUrl: string;
}

export type MetadataResult<T> = { ok: true; data: T } | { ok: false; error: string };

/** Small helper to turn HTTP status codes into a friendly message. */
const unavailableMessage = () =>
  "This video is unavailable, private, age-restricted, or the owner does not allow embedding.";

/**
 * Fetch title, author and thumbnail for one video using YouTube's public oEmbed endpoint.
 * No API key is needed. A failed oEmbed lookup usually means the video cannot be embedded.
 */
export async function fetchVideoMetadata(videoId: string): Promise<MetadataResult<YouTubeVideoMetadata>> {
  if (!isValidYouTubeVideoId(videoId)) {
    return { ok: false, error: "Invalid YouTube video id." };
  }

  const watchUrl = getYouTubeWatchUrl(videoId);
  const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;

  try {
    const response = await fetch(endpoint, {
      signal: AbortSignal.timeout(OEMBED_TIMEOUT_MS),
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      console.warn(`[YouTube] oEmbed failed for ${videoId}: HTTP ${response.status}`);
      return { ok: false, error: unavailableMessage() };
    }

    const data = (await response.json()) as {
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
    };

    return {
      ok: true,
      data: {
        videoId,
        title: typeof data.title === "string" && data.title.trim() ? data.title.trim() : `YouTube video ${videoId}`,
        author: typeof data.author_name === "string" ? data.author_name : undefined,
        thumbnailUrl:
          typeof data.thumbnail_url === "string" && data.thumbnail_url
            ? data.thumbnail_url
            : getYouTubeThumbnailUrl(videoId),
        sourceUrl: watchUrl,
      },
    };
  } catch (error) {
    console.error(`[YouTube] oEmbed request error for ${videoId}:`, error);
    return { ok: false, error: "Could not reach YouTube to check this video. Check the server internet connection." };
  }
}

const IGNORED_PLAYLIST_TITLES = new Set(["Private video", "Deleted video"]);

/**
 * Expand a YouTube playlist into video metadata using YouTube Data API v3.
 * Requires YOUTUBE_API_KEY on the server; the key never goes to the client.
 */
export async function fetchPlaylistVideos(playlistId: string): Promise<MetadataResult<YouTubeVideoMetadata[]>> {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    return {
      ok: false,
      error:
        "Playlist import needs a YouTube Data API v3 key on the server. Set YOUTUBE_API_KEY in apps/server/.env and restart the backend.",
    };
  }

  const videos: YouTubeVideoMetadata[] = [];
  const seen = new Set<string>();
  let pageToken: string | undefined;

  try {
    while (videos.length < PLAYLIST_MAX_ITEMS) {
      const params = new URLSearchParams({
        part: "snippet,contentDetails",
        playlistId,
        maxResults: "50",
        key: apiKey,
      });
      if (pageToken) params.set("pageToken", pageToken);

      const response = await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?${params.toString()}`, {
        signal: AbortSignal.timeout(DATA_API_TIMEOUT_MS),
        headers: { Accept: "application/json" },
      });

      const payload = (await response.json().catch(() => null)) as
        | {
            items?: Array<{
              snippet?: {
                title?: string;
                videoOwnerChannelTitle?: string;
                thumbnails?: { medium?: { url?: string }; high?: { url?: string }; default?: { url?: string } };
              };
              contentDetails?: { videoId?: string };
            }>;
            nextPageToken?: string;
            error?: { message?: string };
          }
        | null;

      if (!response.ok) {
        console.warn(
          `[YouTube] Data API playlist request failed for ${playlistId}: HTTP ${response.status} ${payload?.error?.message ?? ""}`
        );
        if (response.status === 404 || (response.status === 400 && /invalid/i.test(payload?.error?.message ?? ""))) {
          return { ok: false, error: "This playlist was not found. Check the playlist link and that it is public." };
        }
        if (response.status === 403) {
          return {
            ok: false,
            error: "YouTube refused the playlist request. Check that YOUTUBE_API_KEY is valid and the YouTube Data API v3 is enabled.",
          };
        }
        return {
          ok: false,
          error: payload?.error?.message
            ? `YouTube playlist error: ${payload.error.message}`
            : "Could not read this playlist from YouTube.",
        };
      }

      const items = payload?.items ?? [];
      for (const item of items) {
        const videoId = item.contentDetails?.videoId;
        const title = item.snippet?.title?.trim();
        if (!videoId || !isValidYouTubeVideoId(videoId) || !title) continue;
        if (IGNORED_PLAYLIST_TITLES.has(title)) continue;
        if (seen.has(videoId)) continue;

        seen.add(videoId);
        videos.push({
          videoId,
          title,
          author: item.snippet?.videoOwnerChannelTitle || undefined,
          thumbnailUrl:
            item.snippet?.thumbnails?.medium?.url ||
            item.snippet?.thumbnails?.high?.url ||
            getYouTubeThumbnailUrl(videoId),
          sourceUrl: getYouTubeWatchUrl(videoId),
        });

        if (videos.length >= PLAYLIST_MAX_ITEMS) break;
      }

      pageToken = payload?.nextPageToken;
      if (!pageToken) break;
    }
  } catch (error) {
    console.error(`[YouTube] Data API request error for playlist ${playlistId}:`, error);
    return { ok: false, error: "Could not reach YouTube Data API. Check the server internet connection." };
  }

  if (videos.length === 0) {
    return { ok: false, error: "This playlist is empty, private, or has no playable videos." };
  }

  return { ok: true, data: videos };
}
