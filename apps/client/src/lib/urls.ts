/**
 * Resolves API and WS URLs.
 *
 * In production (Vercel), NEXT_PUBLIC_API_URL and NEXT_PUBLIC_WS_URL are
 * required. They are baked into the client bundle at build time, so they must
 * be set in the Vercel project settings before building. We never fall back to
 * window.location.origin in production: a missing value throws instead of
 * silently hitting the Vercel deployment.
 *
 * In local development, when neither variable is set, we fall back to the
 * current origin so a reverse proxy / same-origin setup keeps working.
 */

const isProduction = process.env.NODE_ENV === "production";

function normalizeApiUrl(value: string): string {
  return value.trim().replace(/\/+$/, "");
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

function missingEnvError(missing: string[]): Error {
  const message =
    `[beatsync] Missing required environment variable(s) in production: ${missing.join(", ")}. ` +
    "Set NEXT_PUBLIC_API_URL=https://share-system.onrender.com and " +
    "NEXT_PUBLIC_WS_URL=wss://share-system.onrender.com (or .../ws) in Vercel, then rebuild.";
  console.error(message);
  return new Error(message);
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
      throw missingEnvError(missing);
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