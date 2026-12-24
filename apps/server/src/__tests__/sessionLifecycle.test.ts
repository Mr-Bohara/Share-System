// BeatSync Plus temporary session tests: host end, empty grace, idle sweep,
// reconnect grace, shutdown cleanup, and rate limits.

import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";
import sinon from "sinon";
import { mockR2 } from "@/__tests__/mocks/r2";
import { createMockServer, createMockWs } from "@/__tests__/mocks/websocket";
import { handleOpen } from "@/routes/websocketHandlers";
import { globalManager } from "@/managers/GlobalManager";
import { handleEndSession } from "@/websocket/handlers/handleEndSession";
import { checkRateLimit, resetRateLimits } from "@/utils/rateLimit";
import type { BunServer } from "@/utils/websocket";
import type { WSBroadcastType } from "@beatsync/shared";

mockR2();

let broadcasts: { roomId: string; message: WSBroadcastType }[] = [];

void mock.module("@/utils/responses", () => ({
  sendBroadcast: mock(({ roomId, message }: { roomId: string; message: WSBroadcastType }) => {
    broadcasts.push({ roomId, message });
  }),
  sendToClient: mock(() => {
    /* noop */
  }),
  sendUnicast: mock(() => {
    /* noop */
  }),
  corsHeaders: {},
  jsonResponse: mock(() => new Response()),
  errorResponse: mock(() => new Response()),
}));

function clearRooms(): void {
  for (const id of globalManager.getRoomIds()) {
    globalManager.deleteRoom(id);
  }
}

describe("Temporary session lifecycle", () => {
  let server: BunServer;

  beforeEach(() => {
    broadcasts = [];
    server = createMockServer();
    clearRooms();
    resetRateLimits();
  });

  afterEach(() => {
    delete process.env.ROOM_EMPTY_GRACE_MS;
    delete process.env.ROOM_IDLE_TIMEOUT_MS;
    delete process.env.MEMBER_RECONNECT_GRACE_MS;
    clearRooms();
  });

  it("host end session notifies members, closes sockets, and removes room data", async () => {
    const roomId = "100001";
    const hostWs = createMockWs({ clientId: "host-1", roomId, username: "Host" });
    const guestWs = createMockWs({ clientId: "guest-1", roomId, username: "Guest" });
    handleOpen(hostWs, server);
    handleOpen(guestWs, server);

    const ended = await globalManager.endRoom(roomId, "host", server, "The host ended this session.");

    expect(ended).toBe(true);
    expect(globalManager.hasRoom(roomId)).toBe(false);
    expect(hostWs.close).toHaveBeenCalled();
    expect(guestWs.close).toHaveBeenCalled();

    const endedBroadcast = broadcasts.find(
      (b) => b.roomId === roomId && b.message.type === "ROOM_ENDED" && b.message.reason === "host"
    );
    expect(endedBroadcast).toBeDefined();
  });

  it("only the host can end the session", async () => {
    const roomId = "100002";
    const hostWs = createMockWs({ clientId: "host-1", roomId, username: "Host" });
    const guestWs = createMockWs({ clientId: "guest-1", roomId, username: "Guest" });
    handleOpen(hostWs, server);
    handleOpen(guestWs, server);

    await expect(handleEndSession({ ws: guestWs, message: { type: "END_SESSION" }, server })).rejects.toThrow();
    expect(globalManager.hasRoom(roomId)).toBe(true);

    await handleEndSession({ ws: hostWs, message: { type: "END_SESSION" }, server });
    expect(globalManager.hasRoom(roomId)).toBe(false);
  });

  it("empty room cleanup honors the configurable grace period and cancels on reconnect", async () => {
    process.env.ROOM_EMPTY_GRACE_MS = "1000";
    const clock = sinon.useFakeTimers();
    try {
      const roomId = "100003";
      const ws1 = createMockWs({ clientId: "member-1", roomId, username: "Member" });
      handleOpen(ws1, server);

      // Last member disconnects -> room is kept during the grace period.
      const room = globalManager.getRoom(roomId)!;
      room.removeClient("member-1");
      globalManager.scheduleRoomCleanup(roomId);

      await clock.tickAsync(500);
      expect(globalManager.hasRoom(roomId)).toBe(true);

      // Member reconnects within the grace period -> cleanup is cancelled.
      handleOpen(createMockWs({ clientId: "member-1", roomId, username: "Member" }), server);
      await clock.tickAsync(1000);
      expect(globalManager.hasRoom(roomId)).toBe(true);

      // Disconnect again and wait past the grace period.
      globalManager.getRoom(roomId)!.removeClient("member-1");
      globalManager.scheduleRoomCleanup(roomId);
      await clock.tickAsync(1001);
      expect(globalManager.hasRoom(roomId)).toBe(false);
    } finally {
      clock.restore();
    }
  });

  it("idle sweep removes inactive rooms but never active rooms", async () => {
    process.env.ROOM_IDLE_TIMEOUT_MS = "5000";
    const clock = sinon.useFakeTimers();
    try {
      const inactive = globalManager.getOrCreateRoom("100004");
      const active = globalManager.getOrCreateRoom("100005");
      const activeWs = createMockWs({ clientId: "active-1", roomId: "100005", username: "Active" });
      active.addClient(activeWs);

      await clock.tickAsync(6000);
      active.touch();

      await globalManager.sweepIdleRooms();

      expect(globalManager.hasRoom("100004")).toBe(false);
      expect(globalManager.hasRoom("100005")).toBe(true);
      expect(inactive.hasActiveConnections()).toBe(false);
    } finally {
      clock.restore();
    }
  });

  it("keeps disconnected member data during reconnect grace, then prunes it", () => {
    process.env.MEMBER_RECONNECT_GRACE_MS = "1000";
    const roomId = "100006";
    const room = globalManager.getOrCreateRoom(roomId);
    const ws1 = createMockWs({ clientId: "member-1", roomId, username: "Member One" });
    const ws2 = createMockWs({ clientId: "member-2", roomId, username: "Member Two" });
    room.addClient(ws1);
    room.addClient(ws2);

    room.removeClient("member-1");
    expect(room.getClient("member-1")).toBeDefined();

    // Reconnect within the grace period keeps the same member data.
    const reconnected = createMockWs({ clientId: "member-1", roomId, username: "Member One" });
    room.addClient(reconnected);
    expect(room.getClient("member-1")?.isAdmin).toBe(true);

    room.removeClient("member-1");
    expect(room.pruneDisconnectedClients(1000, Date.now() + 500)).toBe(0);
    expect(room.getClient("member-1")).toBeDefined();

    expect(room.pruneDisconnectedClients(1000, Date.now() + 1500)).toBe(1);
    expect(room.getClient("member-1")).toBeUndefined();
    expect(room.getClient("member-2")).toBeDefined();
  });

  it("shutdown notifies members, closes sockets, and clears all sessions", () => {
    const wsA = createMockWs({ clientId: "a", roomId: "100007", username: "A" });
    const wsB = createMockWs({ clientId: "b", roomId: "100008", username: "B" });
    handleOpen(wsA, server);
    handleOpen(wsB, server);

    globalManager.shutdown(server);

    expect(globalManager.getRoomCount()).toBe(0);
    expect(wsA.close).toHaveBeenCalledWith(1001, "Server shutting down");
    expect(wsB.close).toHaveBeenCalledWith(1001, "Server shutting down");
    const shutdownMessages = broadcasts.filter((b) => b.message.type === "ROOM_ENDED");
    expect(shutdownMessages.filter((b) => b.message.type === "ROOM_ENDED" && b.message.reason === "shutdown")).toHaveLength(2);
  });

  it("rate limiter blocks requests after the configured limit and recovers after the window", () => {
    const clock = sinon.useFakeTimers();
    try {
      expect(checkRateLimit("test", 2, 1000).allowed).toBe(true);
      expect(checkRateLimit("test", 2, 1000).allowed).toBe(true);
      expect(checkRateLimit("test", 2, 1000).allowed).toBe(false);
      clock.tick(1001);
      expect(checkRateLimit("test", 2, 1000).allowed).toBe(true);
    } finally {
      clock.restore();
    }
  });
});
