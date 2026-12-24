import { AUDIO_FILENAMES, IS_DEMO_MODE } from "@/demo";
import { RoomManager } from "@/managers/RoomManager";
import { getSessionConfig } from "@/sessionConfig";
import { sendBroadcast } from "@/utils/responses";
import type { BunServer } from "@/utils/websocket";
import type { DiscoverRoomsType, RoomEndedType } from "@beatsync/shared";

/**
 * GlobalManager is a singleton that manages all active rooms.
 * It handles room creation, deletion, and provides access to individual room managers.
 */

export const CLEANUP_DELAY_MS = 1000 * 60; // 60 seconds (default empty room grace)
export class GlobalManager {
  private rooms = new Map<string, RoomManager>();
  private idleSweepTimer?: ReturnType<typeof setInterval>;

  // Active user count cache
  private activeUserCount = 0;
  private isDirty = true;
  private isCalculating = false;

  /**
   * Get a room by its ID
   */
  getRoom(roomId: string): RoomManager | undefined {
    return this.rooms.get(roomId);
  }

  /**
   * Get or create a room. If the room doesn't exist, it will be created.
   */
  getOrCreateRoom(roomId: string): RoomManager {
    let room = this.rooms.get(roomId);
    if (!room) {
      room = new RoomManager(
        roomId,
        () => this.markActiveUserCountDirty(),
        () => this.scheduleRoomCleanup(roomId)
      );
      if (IS_DEMO_MODE) {
        for (const filename of AUDIO_FILENAMES) {
          room.addAudioSource({ url: `/audio/${encodeURIComponent(filename)}` });
        }
      }
      this.rooms.set(roomId, room);
    }
    return room;
  }

  /**
   * Delete a room from the map
   */
  deleteRoom(roomId: string): void {
    const room = this.rooms.get(roomId);
    if (room) {
      room.clearClientChangeBroadcast();
      this.rooms.delete(roomId);
      console.log(`Room ${roomId} deleted from GlobalManager`);
    }
  }

  /**
   * Get all active rooms as [roomId, room] pairs
   */
  getRooms(): [string, RoomManager][] {
    return Array.from(this.rooms.entries());
  }

  /**
   * Get the count of active rooms
   */
  getRoomCount(): number {
    return this.rooms.size;
  }

  /**
   * Check if a room exists
   */
  hasRoom(roomId: string): boolean {
    return this.rooms.has(roomId);
  }

  /**
   * Iterate over all rooms
   */
  forEachRoom(callback: (room: RoomManager, roomId: string) => void): void {
    this.rooms.forEach(callback);
  }

  /**
   * Get all room IDs
   */
  getRoomIds(): string[] {
    return Array.from(this.rooms.keys());
  }

  /**
   * Mark the active user count cache as dirty.
   * This should be called whenever room client counts change.
   */
  markActiveUserCountDirty(): void {
    this.isDirty = true;
  }

  /**
   * Get the total number of active users across all rooms, using a cache.
   * Recalculates the count only if the cache is dirty.
   */
  getActiveUserCount(): number {
    // If the cache is fresh, return it immediately
    if (!this.isDirty) {
      return this.activeUserCount;
    }

    // If another process is already calculating, return the current value
    // This prevents request pile-ups and race conditions
    if (this.isCalculating) {
      return this.activeUserCount;
    }

    // We are the first to arrive, so we'll do the calculation
    this.isCalculating = true;

    console.log("Calculating active user count");

    try {
      // Calculate fresh count by summing clients from all rooms
      const newCount = Array.from(this.rooms.values()).reduce((acc, room) => acc + room.getNumClients(), 0);

      this.activeUserCount = newCount;
      this.isDirty = false;
    } catch (error) {
      console.error("Failed to recalculate active user count:", error);
      // Keep cache dirty to retry next time
    } finally {
      // Always release the lock
      this.isCalculating = false;
    }

    return this.activeUserCount;
  }

  // Get actual active rooms:
  getActiveRooms(): DiscoverRoomsType {
    const activeRooms = Array.from(this.rooms.values())
      .filter((room) => {
        // Room must have active connections
        if (!room.hasActiveConnections()) return false;

        const playbackState = room.getPlaybackState();
        // Room must be playing
        if (playbackState.type !== "playing") return false;

        // Validate that the playing track actually exists in the room's audio sources
        const audioSources = room.getAudioSources();
        const hasPlayingTrack = audioSources.some((source) => source.url === playbackState.audioSource);

        return hasPlayingTrack;
      })
      .map((room) => room.serialize())
      .sort((a, b) => b.clients.length - a.clients.length) // Sort by client count desc
      .slice(0, 50); // Limit to top 50 rooms

    return activeRooms;
  }

  /**
   * Schedule cleanup for a room if it has no active connections.
   * The grace period is configurable with ROOM_EMPTY_GRACE_MS (default 60 s), so a
   * member who loses their network can reconnect before the room is removed.
   */
  scheduleRoomCleanup(roomId: string): void {
    const room = this.getRoom(roomId);
    if (!room) {
      console.warn(`Cannot schedule cleanup for non-existent room: ${roomId}`);
      return;
    }

    // Only schedule cleanup if room has no active connections
    if (!room.hasActiveConnections()) {
      const graceMs = getSessionConfig().emptyRoomGraceMs;
      room.scheduleCleanup(async () => {
        // Re-check if room still has no active connections when timer fires
        const currentRoom = this.getRoom(roomId);
        if (currentRoom && !currentRoom.hasActiveConnections()) {
          this.rooms.delete(roomId);
          await currentRoom.cleanup();
          console.log(`Room ${roomId} removed after empty grace period`);
        } else {
          console.log(`Room ${roomId} has active connections now, skipping cleanup.`);
        }
      }, graceMs);
    }
  }

  /**
   * End a room immediately: tell connected members, close their sockets, remove
   * all room data from memory, and clean up temporary room files.
   */
  async endRoom(roomId: string, reason: RoomEndedType["reason"], server?: BunServer, message?: string): Promise<boolean> {
    const room = this.rooms.get(roomId);
    if (!room) return false;

    room.cancelCleanup();
    if (server) {
      sendBroadcast({
        server,
        roomId,
        message: { type: "ROOM_ENDED", reason, ...(message ? { message } : {}) },
      });
    }

    // Remove from the map first so close handlers do not re-schedule cleanup.
    this.rooms.delete(roomId);
    const activeMembers = room.getNumClients();
    room.closeAllConnections(reason === "shutdown" ? 1001 : 1000, "Room ended");

    this.markActiveUserCountDirty();
    console.log(`Room ${roomId} ended (${reason}); ${activeMembers} active member(s) notified`);

    await room.cleanup();
    return true;
  }

  /**
   * Delete inactive rooms. A room is inactive when it has no active connections
   * and has been quiet for longer than ROOM_IDLE_TIMEOUT_MS. Active rooms are
   * never removed by the sweep.
   */
  async sweepIdleRooms(now = Date.now()): Promise<number> {
    const cfg = getSessionConfig();
    let removed = 0;

    for (const [roomId, room] of Array.from(this.rooms.entries())) {
      if (room.hasActiveConnections()) continue;
      if (now - room.getLastActivityAt() < cfg.idleRoomTimeoutMs) continue;

      this.rooms.delete(roomId);
      await room.cleanup();
      removed += 1;
      console.log(`Room ${roomId} removed by idle sweep`);
    }

    return removed;
  }

  /**
   * Periodic maintenance: prunes disconnected member data after the reconnect
   * grace period and removes inactive rooms.
   */
  async runMaintenance(now = Date.now()): Promise<void> {
    const cfg = getSessionConfig();
    for (const room of this.rooms.values()) {
      room.pruneDisconnectedClients(cfg.memberReconnectGraceMs, now);
    }
    await this.sweepIdleRooms(now);
  }

  startIdleSweep(): void {
    if (this.idleSweepTimer) return;
    const intervalMs = getSessionConfig().idleSweepIntervalMs;
    this.idleSweepTimer = setInterval(() => {
      void this.runMaintenance();
    }, intervalMs);
  }

  stopIdleSweep(): void {
    if (this.idleSweepTimer) {
      clearInterval(this.idleSweepTimer);
      this.idleSweepTimer = undefined;
    }
  }

  /**
   * Server shutdown: notify members, close every WebSocket, and clear all
   * in-memory sessions. Temporary room data is never persisted.
   */
  shutdown(server?: BunServer): void {
    this.stopIdleSweep();

    if (server) {
      for (const [roomId] of this.rooms) {
        try {
          sendBroadcast({
            server,
            roomId,
            message: { type: "ROOM_ENDED", reason: "shutdown", message: "The server is restarting." },
          });
        } catch {
          // Server may already be stopping; closing sockets still clears state.
        }
      }
    }

    for (const room of this.rooms.values()) {
      room.closeAllConnections(1001, "Server shutting down");
    }
    this.rooms.clear();
    this.markActiveUserCountDirty();
    console.log("All temporary room sessions cleared");
  }
}

// Export singleton instance
export const globalManager = new GlobalManager();
