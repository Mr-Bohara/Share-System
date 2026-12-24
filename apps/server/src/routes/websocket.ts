import { DEMO_ROOM_ID, IS_DEMO_MODE, isValidAdminSecret } from "@/demo";
import { getSessionConfig } from "@/sessionConfig";
import { errorResponse } from "@/utils/responses";
import { checkRateLimit } from "@/utils/rateLimit";
import type { BunServer, WSData } from "@/utils/websocket";

const CREATOR_SECRET = process.env.CREATOR_SECRET;

const ROOM_ID_PATTERN = /^\d{6}$/;
const CLIENT_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const USERNAME_PATTERN = /^[\p{L}\p{N} _.-]{1,24}$/u;

function getClientIp(req: Request, server: BunServer): string {
  // Only trust proxy headers when the server runs behind a trusted reverse proxy.
  if (process.env.TRUST_PROXY === "1") {
    const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    if (forwarded) return forwarded;
  }

  try {
    const ip = (server as unknown as { requestIP?: (request: Request) => { address?: string } | null }).requestIP?.(
      req
    );
    if (ip?.address) return ip.address;
  } catch {
    // requestIP is not available in every runtime
  }
  return "unknown";
}

export const handleWebSocketUpgrade = (req: Request, server: BunServer) => {
  const url = new URL(req.url);
  const roomId = url.searchParams.get("roomId")?.trim();
  const username = url.searchParams.get("username")?.trim();
  const clientId = url.searchParams.get("clientId")?.trim();
  const adminSecret = url.searchParams.get("admin");
  const creatorSecret = url.searchParams.get("creator");

  if (!roomId || !username || !clientId) {
    // Check which parameters are missing and log them
    const missingParams = [];

    if (!roomId) missingParams.push("roomId");
    if (!username) missingParams.push("username");
    if (!clientId) missingParams.push("clientId");

    console.log(`WebSocket connection attempt missing parameters: ${missingParams.join(", ")}`);

    return errorResponse("roomId, username and clientId are required");
  }

  // Validate connection parameters before upgrading.
  if (!ROOM_ID_PATTERN.test(roomId)) {
    return errorResponse("roomId must be a 6-digit room code");
  }
  if (!USERNAME_PATTERN.test(username)) {
    return errorResponse("username must be 1 to 24 letters, numbers, spaces, or . _ -");
  }
  if (!CLIENT_ID_PATTERN.test(clientId)) {
    return errorResponse("clientId is not valid");
  }

  if (IS_DEMO_MODE && roomId !== DEMO_ROOM_ID) {
    console.log(`Demo mode: rejected room ${roomId} (only ${DEMO_ROOM_ID} allowed)`);
    return errorResponse(`Only room ${DEMO_ROOM_ID} is available in demo mode`);
  }

  // Rate-limit new connections per IP (also limits room creation).
  const cfg = getSessionConfig();
  const ip = getClientIp(req, server);
  const limit = checkRateLimit(`ws-upgrade:${ip}`, cfg.wsConnectionsPerMinute, 60_000);
  if (!limit.allowed) {
    console.log(`WebSocket upgrade rate limited for ${ip}`);
    return errorResponse("Too many connection attempts. Please wait and try again.", 429);
  }

  // Check if client provided valid admin secret
  const isAdmin = IS_DEMO_MODE && isValidAdminSecret(adminSecret);

  const isCreator = !IS_DEMO_MODE && !!CREATOR_SECRET && creatorSecret === CREATOR_SECRET;

  const tags = [isAdmin && "admin", isCreator && "creator"].filter(Boolean).join(", ");
  console.log(`WebSocket upgrade room=${roomId}${tags ? ` (${tags})` : ""}`);

  const data: WSData = {
    roomId,
    username: isCreator ? "freemanjiang" : username,
    clientId,
    isAdmin,
    isCreator,
  };

  // Upgrade the connection with the WSData context
  const upgraded = server.upgrade(req, {
    data,
  });

  if (!upgraded) {
    return errorResponse("WebSocket upgrade failed");
  }

  return undefined;
};
