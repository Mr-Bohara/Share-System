/**
 * YouTube URL validation and id extraction.
 * Pure helpers shared by the client (early feedback) and the server (authoritative check).
 */

export type ParsedYouTubeUrl =
  | {
      ok: true;
      kind: "video";
      videoId: string;
      /** Playlist id when the URL also has a `list` parameter. */
      playlistId?: string;
      isShort: boolean;
      isMusic: boolean;
      canonicalUrl: string;
    }
  | {
      ok: true;
      kind: "playlist";
      playlistId: string;
      canonicalUrl: string;
    }
  | {
      ok: false;
      error: string;
    };

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
// YouTube playlist ids vary in length (PL, UU, LL, OL, RD, ...). Keep a safe shape check.
const PLAYLIST_ID_RE = /^[A-Za-z0-9_-]{10,100}$/;

export const isValidYouTubeVideoId = (id: string): boolean => VIDEO_ID_RE.test(id);
export const isValidYouTubePlaylistId = (id: string): boolean => PLAYLIST_ID_RE.test(id);

const isYouTubeHost = (hostname: string): boolean => {
  const host = hostname.toLowerCase();
  return (
    host === "youtu.be" ||
    host === "youtube.com" ||
    host.endsWith(".youtube.com") ||
    host === "youtube-nocookie.com" ||
    host.endsWith(".youtube-nocookie.com")
  );
};

export const getYouTubeThumbnailUrl = (videoId: string): string =>
  `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`;

export const getYouTubeWatchUrl = (videoId: string): string =>
  `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;

export const getYouTubePlaylistUrl = (playlistId: string): string =>
  `https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`;

/**
 * Parse a YouTube single video, Short, Music, or playlist URL.
 * Accepts youtube.com, m.youtube.com, music.youtube.com, youtu.be,
 * youtube-nocookie.com, /watch, /shorts, /embed, /live, and /playlist links.
 */
export function parseYouTubeUrl(input: string): ParsedYouTubeUrl {
  const raw = (input ?? "").trim();
  if (!raw) {
    return { ok: false, error: "Enter a YouTube video or playlist URL." };
  }

  // Add a scheme when the user pastes "youtube.com/watch?v=..." or "youtu.be/..."
  const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw) ? raw : `https://${raw}`;

  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return { ok: false, error: "That is not a valid URL." };
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, error: "Only http and https YouTube URLs are supported." };
  }

  if (!isYouTubeHost(url.hostname)) {
    return { ok: false, error: "Only YouTube links are supported (youtube.com, youtu.be, music.youtube.com)." };
  }

  const host = url.hostname.toLowerCase();
  const isMusic = host.startsWith("music.youtube.com");
  const pathParts = url.pathname.split("/").filter(Boolean).map((part) => decodeURIComponent(part));
  const listParam = url.searchParams.get("list") ?? undefined;
  const validList = listParam && isValidYouTubePlaylistId(listParam) ? listParam : undefined;

  // youtu.be/<videoId>
  if (host === "youtu.be" || host.endsWith(".youtu.be")) {
    const videoId = pathParts[0] ?? "";
    if (isValidYouTubeVideoId(videoId)) {
      return {
        ok: true,
        kind: "video",
        videoId,
        playlistId: validList,
        isShort: false,
        isMusic: false,
        canonicalUrl: getYouTubeWatchUrl(videoId),
      };
    }
    return { ok: false, error: "This youtu.be link does not contain a valid video id." };
  }

  const first = pathParts[0]?.toLowerCase() ?? "";

  // /playlist?list=<playlistId>
  if (first === "playlist") {
    if (listParam && validList) {
      return {
        ok: true,
        kind: "playlist",
        playlistId: validList,
        canonicalUrl: getYouTubePlaylistUrl(validList),
      };
    }
    return { ok: false, error: "This playlist link does not contain a valid playlist id." };
  }

  // /watch?v=<videoId>
  if (first === "watch") {
    const v = url.searchParams.get("v") ?? "";
    if (isValidYouTubeVideoId(v)) {
      return {
        ok: true,
        kind: "video",
        videoId: v,
        playlistId: validList,
        isShort: false,
        isMusic,
        canonicalUrl: getYouTubeWatchUrl(v),
      };
    }
    // A watch link without a valid video id but with a playlist id is a playlist link.
    if (!url.searchParams.get("v") && validList) {
      return {
        ok: true,
        kind: "playlist",
        playlistId: validList,
        canonicalUrl: getYouTubePlaylistUrl(validList),
      };
    }
    return { ok: false, error: "This YouTube link does not contain a valid video id." };
  }

  // /shorts/<videoId>, /embed/<videoId>, /live/<videoId>, /v/<videoId>
  if (first === "shorts" || first === "embed" || first === "live" || first === "v") {
    const v = pathParts[1] ?? "";
    if (isValidYouTubeVideoId(v)) {
      return {
        ok: true,
        kind: "video",
        videoId: v,
        playlistId: validList,
        isShort: first === "shorts",
        isMusic,
        canonicalUrl: getYouTubeWatchUrl(v),
      };
    }
    return { ok: false, error: "This YouTube link does not contain a valid video id." };
  }

  // channel-level playlist links such as /@name/playlists or /channel/... are not playable as-is
  if (validList) {
    return {
      ok: true,
      kind: "playlist",
      playlistId: validList,
      canonicalUrl: getYouTubePlaylistUrl(validList),
    };
  }

  return { ok: false, error: "This is not a YouTube video or playlist URL." };
}
