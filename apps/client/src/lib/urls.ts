/**
 * Resolves API and WS URLs.
 *
 * In production (Vercel), NEXT_PUBLIC_API_URL and NEXT_PUBLIC_WS_URL should be
 * set in the project settings. They are baked into the client bundle at build
 * time. If they are missing we never fall back to window.location.origin (which
 * would hit the Vercel deployment); instead we use the Render backend below and
 * log a clear error so the misconfiguration is visible.
 *
 * In local development, when neither variable is set, we fall back to the
 * current origin so a reverse proxy / same-origin setup keeps working.
 */

const isProduction = process.env.NODE_ENV === "production";

const DEFAULT_PRODUCTION_API_URL = "https://share-system.onrender.com";
const DEFAULT_PRODUCTION_WS_URL = "wss://share-system.onrender.com/ws";

function normalizeApiUrl(value: string): string {
  return value.trim().replace(/\/+$/, "");
}

function toWebSocketOrigin(apiUrl: string): string {
  const normalized = normalizeApiUrl(apiUrl);
  if (normalized.startsWith("https://")) {
    return `wss://${normalized.slice("https://".length)}`;
  }
  if (normalized.startsWith("http://")) {
    return `ws://${normalized.slice("http://".length)}`;
  }
  return normalized;
}

function normalizeWsUrl(value: string): string {
  let url = value.trim().replace(/\/+$/, "");

  // Allow NEXT_PUBLIC_WS_URL to be written with an http(s) origin as well.
  if (url.startsWith("http://")) {
    url = `ws://${url.slice("http://".length)}`;
  } else if (url.startsWith("https://")) {
    url = `wss://${url.slice("https://".length)}`;
  }

  // Accept either a base origin or a full /ws URL without duplicating /ws.
  if (!/\/ws$/i.test(url)) {
    url = `${url}/ws`;
  }

  return url;
}

function apiUrlFromWs(wsUrl: string): string {
  const normalized = normalizeWsUrl(wsUrl).replace(/\/ws$/i, "");
  if (normalized.startsWith("wss://")) {
    return `https://${normalized.slice("wss://".length)}`;
  }
  if (normalized.startsWith("ws://")) {
    return `http://${normalized.slice("ws://".length)}`;
  }
  return normalized;
}

function resolve(): { apiUrl: string; wsUrl: string } {
  const envApi = process.env.NEXT_PUBLIC_API_URL?.trim();
  const envWs = process.env.NEXT_PUBLIC_WS_URL?.trim();

  const hasApi = Boolean(envApi);
  const hasWs = Boolean(envWs);

  if (!hasApi || !hasWs) {
    if (isProduction) {
      const missing: string[] = [];
      if (!hasApi) missing.push("NEXT_PUBLIC_API_URL");
      if (!hasWs) missing.push("NEXT_PUBLIC_WS_URL");
      console.error(
        `[beatsync] Missing environment variable(s) in production: ${missing.join(", ")}. ` +
          "Falling back to the Render backend (https://share-system.onrender.com) instead of the Vercel origin. " +
          "Set NEXT_PUBLIC_API_URL and NEXT_PUBLIC_WS_URL in Vercel to remove this warning."
      );

      if (hasApi && hasWs) {
        // unreachable, kept for clarity
      }

      if (hasApi && !hasWs) {
        const apiUrl = normalizeApiUrl(envApi as string);
        return { apiUrl, wsUrl: normalizeWsUrl(toWebSocketOrigin(apiUrl)) };
      }

      if (!hasApi && hasWs) {
        const wsUrl = normalizeWsUrl(envWs as string);
        return { apiUrl: apiUrlFromWs(wsUrl), wsUrl };
      }

      return {
        apiUrl: DEFAULT_PRODUCTION_API_URL,
        wsUrl: DEFAULT_PRODUCTION_WS_URL,
      };
    }

    if (typeof window !== "undefined") {
      const { protocol, host } = window.location;
      const isSecure = protocol === "https:";
      return {
        apiUrl: `${protocol}//${host}`,
        wsUrl: `${isSecure ? "wss" : "ws"}://${host}/ws`,
      };
    }

    // SSR fallback — empty strings are resolved again on the client.
    return { apiUrl: "", wsUrl: "" };
  }

  return {
    apiUrl: normalizeApiUrl(envApi as string),
    wsUrl: normalizeWsUrl(envWs as string),
  };
}

export function getApiUrl(): string {
  return resolve().apiUrl;
}

export function getWsUrl(): string {
  return resolve().wsUrl;
}