/**
 * Temporary session configuration.
 *
 * Every value is read from the environment with a safe default, so timeouts and
 * rate limits can be changed without editing code. Rooms are kept in memory only.
 */

function intEnv(name: string, fallback: number, min = 1): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < min) return fallback;
  return Math.floor(parsed);
}

export interface SessionConfig {
  /** How long an empty room stays in memory before it is deleted. */
  emptyRoomGraceMs: number;
  /** How long a room with no active connections may stay inactive before the idle sweep deletes it. */
  idleRoomTimeoutMs: number;
  /** How often the idle sweep runs. */
  idleSweepIntervalMs: number;
  /** How long a disconnected member's data is kept so they can reconnect with the same device id. */
  memberReconnectGraceMs: number;
  /** Maximum new WebSocket connections per IP per minute. */
  wsConnectionsPerMinute: number;
  /** Maximum non-NTP client messages per device per 10 seconds. */
  clientMessagesPer10s: number;
  /** Maximum sensitive actions (host end, permissions, admin, YouTube add) per device per minute. */
  sensitiveActionsPerMinute: number;
}

export function getSessionConfig(): SessionConfig {
  return {
    emptyRoomGraceMs: intEnv("ROOM_EMPTY_GRACE_MS", 60_000, 1_000),
    idleRoomTimeoutMs: intEnv("ROOM_IDLE_TIMEOUT_MS", 30 * 60_000, 5_000),
    idleSweepIntervalMs: intEnv("IDLE_SWEEP_INTERVAL_MS", 60_000, 1_000),
    memberReconnectGraceMs: intEnv("MEMBER_RECONNECT_GRACE_MS", 120_000, 1_000),
    wsConnectionsPerMinute: intEnv("RATE_LIMIT_WS_PER_MIN", 60, 1),
    clientMessagesPer10s: intEnv("RATE_LIMIT_MESSAGES_PER_10S", 300, 1),
    sensitiveActionsPerMinute: intEnv("RATE_LIMIT_SENSITIVE_PER_MIN", 30, 1),
  };
}

/** Actions that are limited more strictly than normal messages. */
export const SENSITIVE_ACTIONS = new Set([
  "END_SESSION",
  "SET_ADMIN",
  "SET_PLAYBACK_CONTROLS",
  "YT_ADD_VIDEO",
  "YT_ADD_PLAYLIST",
]);
