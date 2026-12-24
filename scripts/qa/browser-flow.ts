import { tmpdir } from "node:os";
import { join } from "node:path";

// BeatSync Plus browser QA: real Chrome flow + responsive checks (desktop, tablet, mobile).
// Run: bun scripts/qa/browser-flow.ts
// Needs the app running on QA_BASE_URL (default http://localhost:3000) and the API on :8080.
// Env: CHROME_PATH, QA_BASE_URL, QA_CDP_PORT, QA_OUTPUT_DIR
const CHROME =
  process.env.CHROME_PATH ||
  (process.platform === "win32"
    ? "C:/Program Files/Google/Chrome/Application/chrome.exe"
    : process.platform === "darwin"
      ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
      : "/usr/bin/google-chrome");
const BASE_URL = process.env.QA_BASE_URL || "http://localhost:3000";
const OUTPUT_DIR = process.env.QA_OUTPUT_DIR || "local/screens";
const PORT = Number(process.env.QA_CDP_PORT) || 9337;
const ROOM = String(600000 + Math.floor(Math.random() * 200000));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

let pass = 0;
let fail = 0;
const check = (label: string, ok: boolean, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${label}${detail ? ` — ${detail}` : ""}`);
  if (ok) pass++;
  else fail++;
};

const proc = Bun.spawn(
  [
    CHROME,
    "--headless=new",
    "--disable-gpu",
    "--autoplay-policy=no-user-gesture-required",
    "--mute-audio",
    "--no-first-run",
    "--no-default-browser-check",
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${process.env.QA_PROFILE_DIR || join(tmpdir(), "beatsync-qa-chrome-profile")}`,
    "about:blank",
  ],
  { stdout: "ignore", stderr: "ignore" }
);

try {
  let target: any;
  for (let i = 0; i < 30 && !target; i++) {
    await wait(500);
    try {
      const list = (await (await fetch(`http://localhost:${PORT}/json/list`)).json()) as any[];
      target = list.find((t) => t.type === "page");
    } catch {
      // starting
    }
  }
  if (!target) throw new Error("Chrome target not found");

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map<number, (value: any) => void>();
  const errors: string[] = [];
  ws.onmessage = (e) => {
    const msg = JSON.parse(String(e.data));
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)!(msg);
      pending.delete(msg.id);
      return;
    }
    if (msg.method === "Runtime.exceptionThrown") {
      errors.push(msg.params?.exceptionDetails?.exception?.description ?? msg.params?.exceptionDetails?.text ?? "exception");
    }
    if (msg.method === "Runtime.consoleAPICalled" && msg.params?.type === "error") {
      const text = (msg.params.args ?? []).map((a: any) => a.value ?? a.description ?? "").join(" ");
      // Ignore expected third-party/network noise from the YouTube iframe or analytics.
      if (!/youtube|ytimg|googlevideo|posthog|vercel|ERR_BLOCKED|net::ERR/i.test(text)) errors.push(text.slice(0, 300));
    }
  };
  await new Promise<void>((resolve, reject) => {
    ws.onopen = () => resolve();
    ws.onerror = () => reject(new Error("CDP socket error"));
  });
  const send = (method: string, params: Record<string, unknown> = {}) =>
    new Promise<any>((resolve) => {
      const msgId = ++id;
      pending.set(msgId, resolve);
      ws.send(JSON.stringify({ id: msgId, method, params }));
    });
  const evalExpr = async (expression: string) => {
    const res = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    return res.result?.result?.value;
  };
  const navigate = async (url: string) => {
    await send("Page.navigate", { url });
    await wait(1200);
  };
  const waitUntil = async (expression: string, timeoutMs = 25000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (await evalExpr(expression)) return true;
      await wait(400);
    }
    return false;
  };
  const waitText = (text: string, timeoutMs = 25000) =>
    waitUntil(`document.body.innerText.includes(${JSON.stringify(text)})`, timeoutMs);
  const clickText = async (text: string, selector = "button, a") => {
    return evalExpr(`(() => {
      const els = Array.from(document.querySelectorAll(${JSON.stringify(selector)}));
      const el = els.find((x) => (x.innerText || x.textContent || "").trim().includes(${JSON.stringify(text)}));
      if (!el) return false;
      const opts = { bubbles: true, cancelable: true, button: 0, view: window };
      el.dispatchEvent(new PointerEvent("pointerdown", { ...opts, pointerId: 1, isPrimary: true }));
      el.dispatchEvent(new MouseEvent("mousedown", opts));
      el.dispatchEvent(new PointerEvent("pointerup", { ...opts, pointerId: 1, isPrimary: true }));
      el.dispatchEvent(new MouseEvent("mouseup", opts));
      el.click();
      return true;
    })()`);
  };
  const hasHorizontalOverflow = () =>
    evalExpr("document.documentElement.scrollWidth > window.innerWidth + 1");
  const screenshot = async (name: string) => {
    const res = await send("Page.captureScreenshot", { format: "png" });
    if (res.result?.data) {
      await Bun.write(`${OUTPUT_DIR}/${name}.png`, Buffer.from(res.result.data, "base64"));
    }
  };
  const setViewport = async (width: number, height: number, mobile: boolean) => {
    await send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: mobile ? 2 : 1,
      mobile,
    });
    await wait(400);
  };
  const startSystem = async () => {
    for (let i = 0; i < 60; i++) {
      await wait(500);
      const state = await evalExpr(`(() => {
        const b = Array.from(document.querySelectorAll("button")).find((x) => (x.textContent || "").includes("Start System"));
        if (b) { b.click(); return "clicked"; }
        return document.body.innerText.includes("YouTube Watch Party") ? "ready" : "waiting";
      })()`);
      if (state === "clicked" || state === "ready") break;
    }
    return waitText("YouTube Watch Party", 25000);
  };
  const setInput = (selectorJs: string, value: string) =>
    evalExpr(`(() => {
      const input = ${selectorJs};
      if (!input) return false;
      const proto = input.tagName === "TEXTAREA" ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, "value").set;
      setter.call(input, ${JSON.stringify(value)});
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`);

  await send("Page.enable");
  await send("Runtime.enable");
  await Bun.write(`${OUTPUT_DIR}/.keep`, "");
  await setViewport(1440, 900, false);

  // ── 1. Landing page (desktop) ────────────────────────────────────
  await navigate(`${BASE_URL}/`);
  check("landing: hero text and brand title render", await waitText("Every screen."));
  check("landing: title uses BeatSync Plus", (await evalExpr("document.title")).includes("BeatSync Plus"));
  check("landing: create and join actions exist", !!(await waitText("Join with a code")) && !!(await waitText("Create a room")));
  check("landing: privacy note about temporary sessions exists", await waitText("kept in memory"));
  check("landing: no horizontal overflow at 1440px", !(await hasHorizontalOverflow()));
  await screenshot("landing-desktop");

  // ── 2. Create room page ──────────────────────────────────────────
  await clickText("Create a room", "a");
  check("create page: opens /create", await waitUntil("location.pathname === '/create'"));
  check("create page: display name + create button render", await waitText("Create room"));
  check("create page: a display name is filled in", await waitUntil("(document.querySelector('#display-name')?.value || '').length > 0"));
  await screenshot("create-desktop");
  await clickText("Create room", "button");
  check("create page: navigates to a 6-digit room", await waitUntil("/^\\/room\\/\\d{6}$/.test(location.pathname)", 15000));

  // ── 3. Listening room (desktop) ──────────────────────────────────
  check("room: sync gate then player loads", await startSystem());
  check("room: header shows room code and host badge", await waitText("Host"));
  check("room: sync status is clear", (await evalExpr("document.body.innerText")).includes("In sync"));
  check("room: share, members, devices, player and queue panels exist", await evalExpr(
    "['Share', 'Members', 'Devices & sync', 'YouTube Watch Party', 'Shared queue'].every((t) => document.body.innerText.includes(t))"
  ));
  check("room: no horizontal overflow at 1440px", !(await hasHorizontalOverflow()));
  await screenshot("room-desktop");

  // Share dialog
  await evalExpr("document.querySelector('button[aria-label^=\"Share room\"]')?.click()");
  check("share dialog: opens with room code and copy action", await waitText("Invite people to this room"));
  check("share dialog: copy room link exists", await waitText("Copy room link"));
  await screenshot("share-dialog-desktop");
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await wait(400);

  // Add a YouTube video through the UI
  const typed = await setInput("document.querySelector('input[aria-label=\"YouTube URL\"]')", "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  await evalExpr("document.querySelector('input[aria-label=\"YouTube URL\"]')?.closest('form')?.querySelector('button[type=submit]')?.click()");
  const added = await waitText("Rick Astley", 25000);
  check("queue: YouTube link adds a video via the UI", typed && added);
  check("queue: count updates to 1 video", await waitText("1 video"));
  await wait(600);
  await screenshot("room-desktop-queue");

  // Playback control
  await evalExpr("document.querySelector('button[aria-label=\"Play video\"]')?.click()");
  await wait(2500);
  const playingText = await evalExpr("document.body.innerText");
  check("player: play starts playback and shows sync state", playingText.includes("Playing in sync"));
  check("player: no player error overlay after play", !/owner does not allow|unavailable, private|player error/i.test(playingText));
  await screenshot("room-desktop-playing");
  await evalExpr("document.querySelector('button[aria-label=\"Pause video\"]')?.click()");
  await wait(800);

  // Settings tab + host end session
  await clickText("Settings", "[role=tab]");
  check("settings: host controls and end session button render", await waitText("Host controls"));
  check("settings: temporary session note renders", await waitText("Temporary session"));
  await screenshot("room-desktop-settings");
  await clickText("End session for everyone", "button");
  check("end session: confirm dialog opens", await waitText("End this session?"));
  await clickText("End session", "[role=dialog] button");
  check("end session: overlay tells the host the session ended", await waitText("The host ended this session", 10000));
  await screenshot("ended-desktop");

  // ── 4. Tablet viewport ───────────────────────────────────────────
  await setViewport(768, 1024, false);
  await navigate(`${BASE_URL}/room/${ROOM}`);
  check("tablet: room loads and syncs", await startSystem());
  check("tablet: no horizontal overflow at 768px", !(await hasHorizontalOverflow()));
  check("tablet: mobile tab bar is visible", await evalExpr(
    "['Listen','Audio','People','Chat'].every((t) => Array.from(document.querySelectorAll('[role=tab]')).some((x) => (x.textContent||'').includes(t)))"
  ));
  check("tablet: player is large and visible", await evalExpr(
    "(() => { const el = document.querySelector('#yt-player-container'); if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 500 && r.height > 250; })()"
  ));
  await screenshot("room-tablet");

  // ── 5. Mobile viewport ───────────────────────────────────────────
  await setViewport(390, 844, true);
  await navigate(`${BASE_URL}/room/${ROOM}`);
  check("mobile: room loads and syncs", await startSystem());
  check("mobile: no horizontal overflow at 390px", !(await hasHorizontalOverflow()));
  await screenshot("room-mobile");

  await clickText("Audio", "[role=tab]");
  check("mobile: audio tab shows audio queue controls", await waitText("Audio queue"));
  check("mobile: devices panel is reachable", await waitText("Devices & sync"));

  await clickText("People", "[role=tab]");
  check("mobile: people tab shows members", await waitText("Members"));
  check("mobile: people tab shows host settings", await waitText("Host controls"));
  check("mobile: end session control is available to host", await waitText("End session for everyone"));
  check("mobile: no horizontal overflow on people tab", !(await hasHorizontalOverflow()));
  await screenshot("room-mobile-people");

  await clickText("Chat", "[role=tab]");
  check("mobile: chat tab shows message input and studio tab", await evalExpr(
    "!!document.querySelector('textarea[placeholder=\"Message\"]') && document.body.innerText.includes('Studio')"
  ));
  await screenshot("room-mobile-chat");

  // Mobile landing and join page
  await navigate(`${BASE_URL}/`);
  check("mobile: landing renders without overflow", (await waitText("Every screen.")) && !(await hasHorizontalOverflow()));
  await screenshot("landing-mobile");

  await navigate(`${BASE_URL}/join`);
  check("join page: code input renders", await waitUntil("!!document.querySelector('#room-code')"));
  await waitUntil("(document.querySelector('#display-name')?.value || '').length > 0");
  check("join page: join button disabled until 6 digits", await evalExpr(
    "(() => { const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent||'').includes('Join room')); return !!b && b.disabled; })()"
  ));
  await setInput("document.querySelector('#room-code')", "123456");
  check("join page: 6-digit code joins the room", await waitUntil("location.pathname === '/room/123456'", 15000));
  await wait(800);

  // Error pages
  await navigate(`${BASE_URL}/room/12ab`);
  check("error: invalid room page renders a clear message", await waitText("This room code is not valid"));
  await navigate(`${BASE_URL}/does-not-exist`);
  check("error: 404 page renders branded not-found", await waitText("Lost the beat."));
  check("error: 404 page links home", await clickText("Go home", "a"));

  console.log("\nbrowser errors:", errors.length ? errors.slice(0, 8).join(" | ") : "(none)");
  console.log(`\nSUMMARY: ${pass} pass, ${fail} fail`);
  ws.close();
} catch (error) {
  console.error("TEST ERROR:", error);
  fail++;
} finally {
  proc.kill();
}
process.exit(fail > 0 ? 1 : 0);
