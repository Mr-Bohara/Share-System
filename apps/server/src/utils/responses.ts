import type { WSBroadcastType, WSUnicastType } from "@beatsync/shared";
import type { ServerWebSocket } from "bun";
import type { BunServer, WSData } from "@/utils/websocket";

// Set CORS_ORIGIN to your site origin in production (for example https://listen.example.com).
// A wildcard is the default so local development on another port keeps working.
const corsOrigin = process.env.CORS_ORIGIN?.trim() || "*";

export const corsHeaders = {
  "Access-Control-Allow-Origin": corsOrigin,
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  Vary: "Origin",
};

// Helper functions for common responses
export const jsonResponse = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

export const errorResponse = (message: string, status = 400) =>
  new Response(message, {
    status,
    headers: corsHeaders,
  });

// Broadcast to all clients in the room
export const sendBroadcast = ({
  server,
  roomId,
  message,
}: {
  server: BunServer;
  roomId: string;
  message: WSBroadcastType;
}) => {
  server.publish(roomId, JSON.stringify(message));
};

export const sendUnicast = ({ ws, message }: { ws: ServerWebSocket<WSData>; message: WSUnicastType }) => {
  ws.send(JSON.stringify(message));
};

// Send a broadcast-typed message to a single client (e.g., initial state on join)
export const sendToClient = ({ ws, message }: { ws: ServerWebSocket<WSData>; message: WSBroadcastType }) => {
  ws.send(JSON.stringify(message));
};
