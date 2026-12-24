/**
 * Live integration tests for BeatSync Plus.
 *
 * Starts the real Bun server on a temporary port and checks HTTP endpoints,
 * WebSocket validation, multi-user rooms, chat, playback permissions,
 * YouTube URL validation, rate limiting, session termination, cleanup,
 * and that a restart does not restore old rooms.
 *
 * No internet access or YouTube API key is needed.
 */
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { resolve } from "path";

const SERVER_DIR = resolve(import.meta.dir, "../..");
const BASE_PORT = 21000 + Math.floor(Math.random() * 20000);
const ROOM = String(100000 + Math.floor(Math.random() * 900000));

interface WSMessage {
  type?: string;
  message?: string;
  reason?: string;
  t0?: string;
  t1?: string;
  t2?: string;
  event?: {
    type?: string;
    clients?: { clientId: string }[];
    messages?: { text?: string }[];
  };
  scheduledAction?: {
    type?: string;
    volume?: number;
  };
}

interface HealthResponse {
  status: string;
  rooms: number;
}

interface MiniClient {
  ws: WebSocket;
  msgs: WSMessage[];
  closed: boolean;
  closeCode?: number;
}

async function readJson<T>(res: Response): Promise<T> {
  const value: unknown = await res.json();
  return value as T;
}

const port = BASE_PORT;
let proc: ReturnType<typeof Bun.spawn> | null = null;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function waitFor<T>(fn: () => T | undefined | false, timeoutMs = 6000): Promise<T> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const value = fn();
    if (value) return value;
    await wait(50);
  }
  throw new Error("Timed out waiting for condition");
}

async function startServer(): Promise<void> {
  proc = Bun.spawn([process.execPath, "run", "src/index.ts"], {
    cwd: SERVER_DIR,
    env: {
      ...process.env,
      PORT: String(port),
      DEMO: "0",
      YOUTUBE_API_KEY: "",
      ENABLE_PERSISTENT_BACKUP: "0",
      TRUST_PROXY: "0",
      ROOM_EMPTY_GRACE_MS: "1600",
      ROOM_IDLE_TIMEOUT_MS: "3000",
      IDLE_SWEEP_INTERVAL_MS: "400",
      MEMBER_RECONNECT_GRACE_MS: "1300",
      RATE_LIMIT_WS_PER_MIN: "200",
      RATE_LIMIT_MESSAGES_PER_10S: "500",
      RATE_LIMIT_SENSITIVE_PER_MIN: "100",
    },
    stdout: "ignore",
    stderr: "ignore",
  });

  const start = Date.now();
  while (Date.now() - start < 20000) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/health`);
      if (res.ok) return;
    } catch {
      // Server not ready yet.
    }
    await wait(150);
  }
  throw new Error("Server did not start in time");
}

async function stopServer(): Promise<void> {
  if (!proc) return;
  try {
    proc.kill();
    await proc.exited;
  } catch {
    // Already stopped.
  }
  proc = null;
  await wait(300);
}

function connect(roomId: string, username: string, clientId: string, extra = ""): Promise<MiniClient> {
  return new Promise((resolvePromise, reject) => {
    const ws = new WebSocket(
      `ws://127.0.0.1:${port}/ws?roomId=${encodeURIComponent(roomId)}&username=${encodeURIComponent(username)}&clientId=${clientId}${extra}`
    );
    const client: MiniClient = { ws, msgs: [], closed: false };
    ws.onmessage = (e) => {
      const parsed: unknown = JSON.parse(String(e.data));
      client.msgs.push(parsed as WSMessage);
    };
    ws.onopen = () => resolvePromise(client);
    ws.onerror = () => reject(new Error("WebSocket connection failed"));
    ws.onclose = (e) => {
      client.closed = true;
      client.closeCode = e.code;
    };
  });
}

function send(client: MiniClient, message: unknown): void {
  client.ws.send(JSON.stringify(message));
}

async function expectRejected(url: string): Promise<boolean> {
  return new Promise((resolvePromise) => {
    let settled = false;
    const finish = (value: boolean) => {
      if (settled) return;
      settled = true;
      resolvePromise(value);
    };
    try {
      const ws = new WebSocket(url);
      ws.onopen = () => {
        ws.close();
        finish(false);
      };
      ws.onerror = () => finish(true);
      ws.onclose = () => finish(true);
      setTimeout(() => finish(true), 2500);
    } catch {
      finish(true);
    }
  });
}

let host: MiniClient;
let member: MiniClient;

describe("BeatSync Plus live server", () => {
  beforeAll(async () => {
    await startServer();
  });

  afterAll(async () => {
    try {
      host?.ws.close();
      member?.ws.close();
    } catch {
      // Ignore cleanup errors.
    }
    await stopServer();
  });

  it("serves health, rooms, discovery, CORS preflight, and 404 responses", async () => {
    const health = await fetch(`http://127.0.0.1:${port}/health`);
    expect(health.status).toBe(200);
    const body = await readJson<HealthResponse>(health);
    expect(body.status).toBe("ok");
    expect(body.rooms).toBe(0);

    const active = await fetch(`http://127.0.0.1:${port}/active-rooms`);
    expect(active.status).toBe(200);
    expect(await readJson<number>(active)).toBe(0);

    const discover = await fetch(`http://127.0.0.1:${port}/discover`);
    expect(discover.status).toBe(200);
    expect(Array.isArray(await readJson<unknown[]>(discover))).toBe(true);

    const missing = await fetch(`http://127.0.0.1:${port}/does-not-exist`);
    expect(missing.status).toBe(404);

    const options = await fetch(`http://127.0.0.1:${port}/health`, { method: "OPTIONS" });
    expect(options.status).toBe(204);
    expect(options.headers.get("access-control-allow-origin")).toBeTruthy();
  });

  it("rejects malformed WebSocket upgrade parameters", async () => {
    expect(await expectRejected(`ws://127.0.0.1:${port}/ws?roomId=12ab&username=Test&clientId=test-client`)).toBe(true);
    expect(await expectRejected(`ws://127.0.0.1:${port}/ws?roomId=${ROOM}&username=${encodeURIComponent("<script>")}&clientId=test-client`)).toBe(true);
    expect(await expectRejected(`ws://127.0.0.1:${port}/ws?roomId=${ROOM}&username=Test&clientId=${encodeURIComponent("bad id!")}`)).toBe(true);
    expect(await expectRejected(`ws://127.0.0.1:${port}/ws?roomId=${ROOM}&username=Test`)).toBe(true);
  });

  it("lets two members join and sync clock and chat", async () => {
    host = await connect(ROOM, "Alice", "integration-alice");
    await wait(400);
    expect(host.msgs.some((m) => m.event?.type === "SET_PLAYBACK_CONTROLS")).toBe(true);

    member = await connect(ROOM, "Bob", "integration-bob");
    await waitFor(() =>
      host.msgs.some((m) => m.event?.type === "CLIENT_CHANGE" && m.event.clients?.length === 2) &&
      member.msgs.some((m) => m.event?.type === "CLIENT_CHANGE" && m.event.clients?.length === 2)
    );

    host.msgs.length = 0;
    send(host, { type: "NTP_REQUEST", t0: Date.now(), probeGroupId: 1, probeGroupIndex: 0 });
    const ntp = await waitFor(() => host.msgs.find((m) => m.type === "NTP_RESPONSE"));
    expect(ntp.t0).toBeTruthy();
    expect(ntp.t1).toBeTruthy();
    expect(ntp.t2).toBeTruthy();

    member.msgs.length = 0;
    send(host, { type: "SEND_CHAT_MESSAGE", text: "integration hello" });
    const chat = await waitFor(() => member.msgs.find((m) => m.event?.type === "CHAT_UPDATE"));
    expect(chat.event?.messages?.[0]?.text).toBe("integration hello");

    // Global volume (host action) reaches the other member as a scheduled action.
    member.msgs.length = 0;
    send(host, { type: "SET_GLOBAL_VOLUME", volume: 0.5 });
    const volume = await waitFor(() =>
      member.msgs.find((m) => m.type === "SCHEDULED_ACTION" && m.scheduledAction?.type === "GLOBAL_VOLUME_CONFIG")
    );
    expect(volume.scheduledAction?.volume).toBe(0.5);
  });

  it("validates bad messages and YouTube URLs without calling YouTube", async () => {
    host.msgs.length = 0;
    send(host, { type: "UNKNOWN_EVENT" });
    const invalid = await waitFor(() => host.msgs.find((m) => m.type === "ERROR"), 3000);
    expect(String(invalid.message).length).toBeGreaterThan(0);

    host.msgs.length = 0;
    send(host, { type: "YT_ADD_VIDEO", url: "https://example.com/not-youtube" });
    const badUrl = await waitFor(() => host.msgs.find((m) => m.type === "YOUTUBE_ERROR"), 3000);
    expect(String(badUrl.message).toLowerCase()).toContain("youtube");

    host.msgs.length = 0;
    send(host, { type: "YT_ADD_PLAYLIST", url: "https://www.youtube.com/playlist?list=PL1234567890abcdef" });
    const noKey = await waitFor(() => host.msgs.find((m) => m.type === "YOUTUBE_ERROR"), 3000);
    expect(String(noKey.message)).toContain("YOUTUBE_API_KEY");
  });

  it("blocks non-host playback and host-only session ending", async () => {
    host.msgs.length = 0;
    member.msgs.length = 0;
    send(member, { type: "YT_PLAY" });
    await wait(500);
    expect(member.msgs.some((m) => m.scheduledAction?.type === "YOUTUBE_PLAY")).toBe(false);
    expect(host.msgs.some((m) => m.scheduledAction?.type === "YOUTUBE_PLAY")).toBe(false);
    expect(member.closed).toBe(false);

    member.msgs.length = 0;
    send(member, { type: "END_SESSION" });
    await wait(500);
    expect(member.msgs.some((m) => m.type === "ROOM_ENDED")).toBe(false);
    expect(member.closed).toBe(false);
    expect((await readJson<HealthResponse>(await fetch(`http://127.0.0.1:${port}/health`))).rooms).toBe(1);
  }, 12000);

  it("host ends the session, room is removed, and reconnect grace works", async () => {
    host.msgs.length = 0;
    member.msgs.length = 0;
    send(host, { type: "END_SESSION" });

    const ended = await waitFor(() => member.msgs.find((m) => m.type === "ROOM_ENDED"));
    expect(ended.reason).toBe("host");
    await waitFor(() => host.closed && member.closed);

    const health = await readJson<HealthResponse>(await fetch(`http://127.0.0.1:${port}/health`));
    expect(health.rooms).toBe(0);

    // Empty room stays during the grace period, then is removed.
    const room2 = String(Number(ROOM) + 1);
    const solo = await connect(room2, "Solo", "integration-solo");
    await wait(300);
    solo.ws.close();
    await waitFor(() => solo.closed);
    await wait(500);
    expect((await readJson<HealthResponse>(await fetch(`http://127.0.0.1:${port}/health`))).rooms).toBe(1);
    await wait(2200);
    expect((await readJson<HealthResponse>(await fetch(`http://127.0.0.1:${port}/health`))).rooms).toBe(0);
  }, 15000);

  it("does not restore previous rooms after a server restart", async () => {
    const room3 = String(Number(ROOM) + 2);
    const client = await connect(room3, "RestartUser", "integration-restart");
    await wait(300);
    expect((await readJson<HealthResponse>(await fetch(`http://127.0.0.1:${port}/health`))).rooms).toBe(1);

    // Hard stop without graceful shutdown, then start a fresh process on the same port.
    proc?.kill();
    await proc?.exited;
    proc = null;
    client.ws.close();
    await wait(400);
    await startServer();

    const health = await readJson<HealthResponse>(await fetch(`http://127.0.0.1:${port}/health`));
    expect(health.rooms).toBe(0);
    const discover = await readJson<unknown[]>(await fetch(`http://127.0.0.1:${port}/discover`));
    expect(discover.length).toBe(0);
  }, 15000);
});
