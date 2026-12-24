import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(new URL("../Skyloong_SK61_GK61_Experimental.js", import.meta.url), "utf8");
const realDateNow = Date.now;
let importSequence = 0;
let passed = 0;

function crc16(bytes) {
  let crc = 0xffff;
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) crc = ((crc << 1) ^ ((crc & 0x8000) ? 0x1021 : 0)) & 0xffff;
  }
  return crc;
}
assert.equal(crc16(Buffer.from("123456789")), 0x29b1, "CRC16/CCITT-FALSE reference vector");

function response(packet, model) {
  const bytes = new Array(64).fill(0);
  bytes[0] = packet[1];
  bytes[1] = packet[2];
  // Mode/config replies legitimately have zero status on the tested unit.
  bytes[2] = [0x01, 0x1a].includes(bytes[0]) || (bytes[0] === 0x15 && bytes[1] === 3) ? 1 : 0;
  if (bytes[0] === 0x01 && bytes[1] === 0x08) {
    for (let i = 0; i < 4; i++) bytes[8 + i] = (model >>> (8 * i)) & 255;
  }
  return seal(bytes);
}

function seal(bytes) {
  bytes[6] = 0;
  bytes[7] = 0;
  const sum = crc16(bytes);
  bytes[6] = sum & 255;
  bytes[7] = sum >>> 8;
  return bytes;
}

async function harness({ reportId = true, model = 656801884, fault = null, forced = null, canvasColor = [10, 20, 30], startupColor = "#202020" } = {}) {
  const state = { now: 10000, writes: [], logs: [], clears: 0, pauses: [], current: [], currentFault: null, faultWrites: 0, canvasColor, reports: [] };
  Date.now = () => state.now;
  delete globalThis.LightingMode;
  delete globalThis.forcedColor;
  globalThis.startupColor = startupColor;
  if (forced !== null) {
    globalThis.LightingMode = "Forced";
    globalThis.forcedColor = forced;
  }
  globalThis.device = {
    pause(milliseconds) { state.pauses.push(milliseconds); state.now += milliseconds; },
    clearReadBuffer() { state.clears++; state.reports.length = 0; },
    write(packet, length) {
      assert.equal(length, 65, "HID write includes zero report ID");
      assert.equal(packet.length, 65);
      assert.equal(packet[0], 0);
      assert.ok(packet[6] <= 56, "payload stays within one HID report");
      const body = packet.slice(1);
      const sentCrc = body[6] | (body[7] << 8);
      body[6] = 0;
      body[7] = 0;
      assert.equal(crc16(body), sentCrc, "every outgoing packet has a valid CRC");
      state.current = [...packet];
      state.writes.push([...packet]);
      state.currentFault = null;
      if (fault?.enabled && packet[1] === fault.op && packet[2] === fault.sub) {
        if (fault.permanent || state.faultWrites === 0) {
          state.currentFault = fault.kind;
          state.faultWrites++;
        }
      }
    },
    read() {
      if (state.reports.length) {
        const bytes = state.reports.shift();
        return reportId ? [0, ...bytes] : bytes;
      }
      if (state.currentFault === "missing") return [];
      let bytes = response(state.current, model);
      if (state.currentFault === "nak") { bytes[2] = 0; seal(bytes); }
      if (state.currentFault === "corrupt") bytes[8] ^= 0x40;
      if (state.currentFault === "short") bytes = bytes.slice(0, 12);
      if (state.currentFault === "unrelated") { bytes[0] = 0x18; seal(bytes); }
      return reportId ? [0, ...bytes] : bytes;
    },
    color(x, y) { return typeof state.canvasColor === "function" ? state.canvasColor(x, y) : state.canvasColor; },
    log(message) { state.logs.push(String(message)); }
  };
  const url = "data:text/javascript;base64," + Buffer.from(source).toString("base64") + "#test-" + importSequence++;
  const plugin = await import(url);
  return { plugin, state, fault };
}

function initialize(h) {
  const before = h.state.now;
  h.plugin.Initialize();
  assert.equal(h.state.now - before, 2000, "Initialize waits for USB startup itself");
  assert.equal(h.state.pauses.at(-1), 2000, "startup delay is two seconds");
}

function assertInitialized(h, expected = 1) {
  assert.equal(h.state.logs.filter(line => line.includes("initialized")).length, expected);
}

function bufferFromWrites(writes, op, sub, length) {
  const bytes = new Array(length).fill(0);
  for (const packet of writes.filter(p => p[1] === op && p[2] === sub)) {
    const offset = packet[3] | (packet[4] << 8);
    for (let i = 0; i < packet[6]; i++) bytes[offset + i] = packet[9 + i];
  }
  return bytes;
}

function uint32(bytes, index) {
  const offset = index * 4;
  return (bytes[offset] | bytes[offset + 1] << 8 | bytes[offset + 2] << 16 | bytes[offset + 3] << 24) >>> 0;
}

function keyReport(keys) {
  const bytes = new Array(64).fill(0);
  bytes[0] = 0x15;
  bytes[1] = 4;
  for (const key of keys) bytes[8 + Math.floor(key / 8)] |= 1 << (key % 8);
  return seal(bytes);
}

function render(h, milliseconds = 50) {
  h.state.now += milliseconds;
  h.plugin.Render();
}

function physicalKeys(h, keys) {
  h.state.reports.push(keyReport(keys));
  // Reports can arrive during an outgoing frame; the following frame must
  // reflect their action even when the current frame was already sampled.
  render(h);
  render(h);
}

function shortcut(h, index) {
  physicalKeys(h, [0]);
  physicalKeys(h, [0, index]);
}

function frame(h) {
  return bufferFromWrites(h.state.writes, 0x1a, 1, 528);
}

function pixel(h, index = 0) {
  return frame(h).slice(index * 4, index * 4 + 4);
}

function assertOnlyDriverMode(h) {
  assert.ok(h.state.writes.filter(p => p[1] === 0x0b).every(p => p[2] === 5), "lighting shortcuts preserve Driver mode");
}

async function test(name, callback) {
  try {
    await callback();
    passed++;
    console.log("PASS " + name);
  } finally {
    Date.now = realDateNow;
    delete globalThis.device;
    delete globalThis.LightingMode;
    delete globalThis.forcedColor;
    delete globalThis.startupColor;
  }
}

await test("Initialize boots USB without Render, accepts valid CRC/zero mode status and exports LEDs", async () => {
  const h = await harness();
  assert.equal(h.plugin.Validate({ interface: 1, usage_page: 0xff00, usage: 0x50 }), true);
  assert.equal(h.plugin.Validate({ interface: 0, usage_page: 1, usage: 6 }), false);
  assert.equal(h.plugin.Validate({ interface: 1, usage_page: 0xff00, usage: 1 }), false);
  const names = h.plugin.LedNames(), positions = h.plugin.LedPositions(), size = h.plugin.Size();
  assert.equal(names.length, 61);
  assert.equal(new Set(names).size, 61);
  assert.equal(positions.length, 61);
  assert.ok(positions.every(([x, y]) => x >= 0 && y >= 0 && x < size[0] && y < size[1]));
  initialize(h);
  assertInitialized(h);
  assert.equal(h.state.clears, 1);
  const modeIndex = h.state.writes.findIndex(p => p[1] === 0x0b && p[2] === 5);
  assert.ok(modeIndex >= 0);
  assert.equal(h.state.writes[modeIndex + 1][1], 0x0c, "official post-mode ping occurs before configuration");
  assert.ok(h.state.writes.some(p => p[1] === 0x1a && p[2] === 2), "Initialize commits its first frame");
});

await test("all photo Fn navigation, media, Windows lock and F1-F12 use exact RAM values", async () => {
  const h = await harness();
  initialize(h);
  const normal = bufferFromWrites(h.state.writes, 0x16, 1, 448);
  const fn = bufferFromWrites(h.state.writes, 0x16, 2, 448);
  assert.equal(normal.length, 448);
  assert.equal(fn.length, 448);
  assert.equal(uint32(normal, 8), 0x02000040, "normal Right Alt remains a modifier");
  // Logical slots are independently taken from the manufacturer's SK61
  // matrix, while these actions follow the user's photographed keycaps.
  const photo = [
    [47, 0x02003500, "Escape/backtick"],
    [18, 0x02004600, "I/PrintScreen"], [24, 0x02004700, "O/ScrollLock"], [25, 0x02004800, "P/Pause"],
    [19, 0x02004900, "J/Insert"], [20, 0x02004a00, "K/Home"], [21, 0x02004b00, "L/PageUp"],
    [22, 0x02004c00, "M/Delete"], [59, 0x02004e00, "comma/PageDown"], [60, 0x02004d00, "period/End"],
    [10, 0x030000cd, "A/PlayPause"], [28, 0x030000b6, "S/Previous"], [13, 0x030000b5, "D/Next"],
    [15, 0x030000e2, "F/Mute"], [16, 0x030000ea, "G/VolumeDown"], [17, 0x030000e9, "H/VolumeUp"],
    [5, 0x0a020002, "Windows lock"]
  ];
  for (const [index, value, label] of photo) assert.equal(uint32(fn, index), value, label);
  for (const [index, value] of [[61, 0x02005200], [7, 0x02005200], [8, 0x02005000], [1, 0x02005100], [6, 0x02004f00]]) {
    assert.equal(uint32(fn, index), value, "Fn navigation mapping at logical slot " + index);
  }
  for (const [i, index] of [36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 51, 52].entries()) {
    assert.equal(uint32(fn, index), (0x02000000 | ((0x3a + i) << 8)) >>> 0);
  }
  for (const index of [48, 53, 54, 55, 56, 57, 26, 32, 14, 27]) {
    assert.equal(uint32(fn, index), 0x02000000, "software lighting slot " + index + " produces no native key/profile action");
    assert.notEqual(uint32(normal, index), 0x02000000, "normal typing remains enabled at slot " + index);
  }
  assertOnlyDriverMode(h);
  const reportIndex = h.state.writes.findIndex(p => p[1] === 0x15 && p[2] === 3);
  const lastTableIndex = h.state.writes.findLastIndex(p => p[1] === 0x16);
  assert.ok(reportIndex > lastTableIndex, "physical key reports are enabled after both RAM key tables");
  assert.equal(h.state.writes[reportIndex][9], 1, "15:03 enables reports with payload byte 1");
});

await test("Canvas frame uses native brightness and updates all 61 mapped LEDs", async () => {
  const h = await harness();
  initialize(h);
  const config = h.state.writes.find(p => p[1] === 0x17);
  assert.equal(config[11], 20, "global brightness is in native 0-20 range");
  h.state.now += 50;
  h.plugin.Render();
  const frame = bufferFromWrites(h.state.writes, 0x1a, 1, 528);
  assert.equal(frame.filter((_, i) => i % 4 === 3 && frame[i] === 100).length, 61);
  for (const index of [0, 13, 28, 40, 52, 53, 54, 55, 57, 59, 60, 61, 62]) {
    assert.deepEqual(frame.slice(index * 4, index * 4 + 4), [10, 20, 30, 100]);
  }
  assert.ok(h.state.writes.some(p => p[1] === 0x1a && p[2] === 2), "complete frame is committed");
  const count = h.state.writes.length;
  h.state.now += 49;
  h.plugin.Render();
  assert.equal(h.state.writes.length, count, "render is capped at 20 FPS");
});

await test("Initialize sends a non-black Forced frame without any Render or Canvas call", async () => {
  const h = await harness({ forced: "#1234ab" });
  globalThis.device.color = () => { throw new Error("Canvas must not be sampled in Forced mode"); };
  initialize(h);
  assertInitialized(h);
  const frame = bufferFromWrites(h.state.writes, 0x1a, 1, 528);
  assert.deepEqual(frame.slice(0, 4), [0x12, 0x34, 0xab, 100]);
  assert.ok(h.state.writes.some(p => p[1] === 0x1a && p[2] === 2));
});

await test("initial black Canvas lights all mapped keys with the neutral startup color without Render", async () => {
  const h = await harness({ canvasColor: [0, 0, 0] });
  initialize(h);
  assertInitialized(h);
  const frame = bufferFromWrites(h.state.writes, 0x1a, 1, 528);
  for (const index of [0, 13, 28, 40, 52, 53, 54, 55, 57, 59, 60, 61, 62]) {
    assert.deepEqual(frame.slice(index * 4, index * 4 + 4), [32, 32, 32, 100]);
  }
  assert.equal(frame.filter((_, i) => i % 4 === 3 && frame[i] === 100).length, 61);
});

await test("startup fallback persists until any Canvas pixel is non-black, then later black is respected", async () => {
  const h = await harness({ canvasColor: [0, 0, 0], startupColor: "#123456" });
  initialize(h);
  h.state.now += 10000;
  h.plugin.Render();
  let frame = bufferFromWrites(h.state.writes, 0x1a, 1, 528);
  assert.deepEqual(frame.slice(0, 4), [0x12, 0x34, 0x56, 100], "fallback is not time-limited");
  h.state.canvasColor = (x, y) => x === 0 && y === 0 ? [4, 0, 0] : [0, 0, 0];
  h.state.now += 50;
  h.plugin.Render();
  frame = bufferFromWrites(h.state.writes, 0x1a, 1, 528);
  assert.deepEqual(frame.slice(0, 4), [4, 0, 0, 100], "one non-black pixel releases the whole Canvas frame");
  assert.deepEqual(frame.slice(53 * 4, 53 * 4 + 4), [0, 0, 0, 100], "black keys are forwarded in that same frame");
  h.state.canvasColor = [0, 0, 0];
  h.state.now += 50;
  h.plugin.Render();
  frame = bufferFromWrites(h.state.writes, 0x1a, 1, 528);
  assert.deepEqual(frame.slice(0, 4), [0, 0, 0, 100], "subsequent black is intentional");
});

await test("Forced black never receives the startup fallback, including a later switch to Canvas", async () => {
  const h = await harness({ forced: "#000000", canvasColor: [0, 0, 0] });
  initialize(h);
  let frame = bufferFromWrites(h.state.writes, 0x1a, 1, 528);
  assert.deepEqual(frame.slice(0, 4), [0, 0, 0, 100]);
  globalThis.LightingMode = "Canvas";
  h.state.now += 50;
  h.plugin.Render();
  frame = bufferFromWrites(h.state.writes, 0x1a, 1, 528);
  assert.deepEqual(frame.slice(0, 4), [0, 0, 0, 100], "Forced mode already ended startup waiting");
});

await test("USB recovery preserves intentional black while a new Initialize restores startup waiting", async () => {
  const fault = { enabled: false, op: 0x1a, sub: 2, kind: "missing", permanent: true };
  const h = await harness({ fault });
  initialize(h);
  h.state.canvasColor = [0, 0, 0];
  fault.enabled = true;
  h.state.now += 50;
  h.plugin.Render();
  assert.ok(h.state.logs.some(line => line.includes("recovery scheduled")));
  fault.enabled = false;
  h.state.now += 1000;
  h.plugin.Render();
  assertInitialized(h, 2);
  let frame = bufferFromWrites(h.state.writes, 0x1a, 1, 528);
  assert.deepEqual(frame.slice(0, 4), [0, 0, 0, 100], "recovery does not re-enable fallback");
  h.plugin.Shutdown();
  initialize(h);
  frame = bufferFromWrites(h.state.writes, 0x1a, 1, 528);
  assert.deepEqual(frame.slice(0, 4), [32, 32, 32, 100], "a new connection starts waiting again");
});

await test("asynchronous physical key reports are handled before the actual command ACK", async () => {
  const h = await harness();
  initialize(h);
  const before = h.state.writes.length;
  h.state.reports.push(keyReport([0, 56]));
  render(h);
  assert.equal(h.state.reports.length, 0, "15:04 is consumed while awaiting the frame ACK");
  assert.equal(h.state.writes.length - before, 12, "an asynchronous report does not cause a command retry");
  render(h);
  assert.deepEqual(pixel(h), [10, 20, 30, 90], "Fn+semicolon lowers brightness by ten");
  assert.equal(h.state.logs.some(line => line.includes("recovery scheduled")), false);
  assertOnlyDriverMode(h);
});

for (const reportId of [false, true]) {
  await test("Fn lighting requires a new physical key-down edge, report ID " + reportId, async () => {
    const h = await harness({ reportId });
    initialize(h);
    physicalKeys(h, [48]);
    assert.deepEqual(pixel(h), [10, 20, 30, 100], "ordinary Backspace does not change lighting");
    physicalKeys(h, [0, 48]);
    assert.deepEqual(pixel(h), [10, 20, 30, 100], "pressing Fn after an already held key does not trigger it");
    physicalKeys(h, [0]);
    physicalKeys(h, [0, 48]);
    assert.deepEqual(pixel(h), [0, 0, 0, 100], "Fn+Backspace switches every LED off");
    for (const index of [13, 28, 40, 52, 53, 54, 55, 57, 59, 60, 61, 62]) {
      assert.deepEqual(pixel(h, index), [0, 0, 0, 100]);
    }
    physicalKeys(h, [0, 48]);
    assert.deepEqual(pixel(h), [0, 0, 0, 100], "duplicate held reports do not toggle again");
    shortcut(h, 48);
    assert.deepEqual(pixel(h), [10, 20, 30, 100], "release and another down edge restore lighting");
    assertOnlyDriverMode(h);
  });
}

await test("invalid or unrelated physical reports never activate lighting shortcuts", async () => {
  const h = await harness();
  initialize(h);
  const corrupt = keyReport([0, 48]);
  corrupt[8] ^= 0x40;
  const short = keyReport([0, 48]).slice(0, 24);
  const unrelated = keyReport([0, 48]);
  unrelated[0] = 0x18;
  seal(unrelated);
  h.state.reports.push(corrupt, short, unrelated);
  render(h);
  render(h);
  assert.deepEqual(pixel(h), [10, 20, 30, 100]);
  physicalKeys(h, [0, 48]);
  assert.deepEqual(pixel(h), [0, 0, 0, 100], "ignored reports did not alter the held-key state");
});

await test("physical reports can describe multiple held keys without mistaking other bitmap bits for Fn", async () => {
  const h = await harness();
  initialize(h);
  physicalKeys(h, [10, 18, 26, 56, 64, 127]);
  assert.deepEqual(pixel(h), [10, 20, 30, 100], "no Fn bit means no software action in any bitmap byte");
  physicalKeys(h, [0, 64, 127]);
  physicalKeys(h, [0, 56, 64, 127]);
  assert.deepEqual(pixel(h), [10, 20, 30, 90], "Fn remains bit zero with higher physical slots held");
});

await test("brightness shortcuts clamp per-LED alpha to 0-100 without changing native global brightness", async () => {
  const h = await harness();
  initialize(h);
  shortcut(h, 56);
  shortcut(h, 56);
  shortcut(h, 56);
  assert.deepEqual(pixel(h), [10, 20, 30, 70]);
  shortcut(h, 57);
  assert.deepEqual(pixel(h), [10, 20, 30, 80]);
  for (let i = 0; i < 10; i++) shortcut(h, 56);
  assert.deepEqual(pixel(h), [10, 20, 30, 0], "dimming clamps at zero");
  for (let i = 0; i < 12; i++) shortcut(h, 57);
  assert.deepEqual(pixel(h), [10, 20, 30, 100], "brightening clamps at one hundred");
  const output = frame(h);
  assert.equal(output.filter((value, i) => i % 4 === 3 && value === 100).length, 61);
  assert.ok(h.state.writes.filter(p => p[1] === 0x17).every(p => p[11] === 20), "native brightness remains at its valid maximum twenty");
  assertOnlyDriverMode(h);
});

await test("pause freezes unscaled Canvas colors while brightness and power remain independently usable", async () => {
  const h = await harness();
  initialize(h);
  shortcut(h, 55);
  h.state.canvasColor = [100, 150, 200];
  render(h, 500);
  assert.deepEqual(pixel(h), [10, 20, 30, 100], "backslash pauses the last color frame");
  shortcut(h, 56);
  shortcut(h, 56);
  assert.deepEqual(pixel(h), [10, 20, 30, 80], "brightness is applied once to the frozen unscaled frame");
  shortcut(h, 48);
  assert.deepEqual(pixel(h), [0, 0, 0, 80]);
  shortcut(h, 48);
  assert.deepEqual(pixel(h), [10, 20, 30, 80], "power cycling does not discard the paused colors");
  shortcut(h, 55);
  assert.deepEqual(pixel(h), [100, 150, 200, 80], "another backslash resumes live Canvas sampling");
  assertOnlyDriverMode(h);
});

await test("brackets cycle through software presets and wrap while Q/W select sync/static", async () => {
  const h = await harness({ forced: "#4080c0" });
  globalThis.LightingMode = "Canvas";
  initialize(h);
  shortcut(h, 54);
  assert.deepEqual(pixel(h), [64, 128, 192, 100], "right bracket selects static after sync");
  shortcut(h, 53);
  assert.deepEqual(pixel(h), [10, 20, 30, 100], "left bracket returns from static to sync");
  shortcut(h, 53);
  assert.notDeepEqual(pixel(h, 0), pixel(h, 13), "previous wraps from sync to a spatial rainbow");
  shortcut(h, 54);
  assert.deepEqual(pixel(h), [10, 20, 30, 100], "next wraps from rainbow to sync");
  shortcut(h, 32);
  assert.deepEqual(pixel(h), [64, 128, 192, 100], "Fn+W selects static from the configured forced color");
  h.state.canvasColor = [21, 43, 65];
  shortcut(h, 26);
  assert.deepEqual(pixel(h), [21, 43, 65, 100], "Fn+Q returns to Canvas sync");
  globalThis.LightingMode = "Forced";
  render(h);
  assert.deepEqual(pixel(h), [64, 128, 192, 100], "sync continues to honor SignalRGB's Forced parameter");
  assertOnlyDriverMode(h);
});

await test("Fn+E produces a three-second breathing cycle in the selected color", async () => {
  const h = await harness({ forced: "#4080c0" });
  globalThis.LightingMode = "Canvas";
  initialize(h);
  shortcut(h, 14);
  const before = pixel(h);
  render(h, 750);
  const later = pixel(h);
  assert.notDeepEqual(later, before, "breathing changes without another physical key");
  assert.equal(later[3], 100);
  assert.ok(later[0] <= 64 && later[1] <= 128 && later[2] <= 192);
  assert.ok(Math.abs(later[1] - later[0] * 2) <= 1 && Math.abs(later[2] - later[0] * 3) <= 2, "breathing scales the configured RGB channels together");
  render(h, 3000);
  assert.deepEqual(pixel(h), later, "breathing repeats after three seconds");
  assertOnlyDriverMode(h);
});

await test("Fn+R produces a spatial rainbow with a five-second cycle", async () => {
  const h = await harness();
  initialize(h);
  shortcut(h, 27);
  const before = pixel(h);
  assert.notDeepEqual(pixel(h, 13), before, "opposite ends of the top row receive different hues");
  render(h, 1250);
  const later = pixel(h);
  assert.notDeepEqual(later, before, "rainbow advances without another physical key");
  assert.equal(later[3], 100);
  render(h, 5000);
  assert.deepEqual(pixel(h), later, "rainbow repeats after five seconds");
  assertOnlyDriverMode(h);
});

await test("selecting a preset or cycle action re-enables lighting and resumes a paused effect", async () => {
  const h = await harness({ forced: "#123456" });
  globalThis.LightingMode = "Canvas";
  initialize(h);
  shortcut(h, 55);
  shortcut(h, 48);
  assert.deepEqual(pixel(h), [0, 0, 0, 100]);
  shortcut(h, 32);
  assert.deepEqual(pixel(h), [18, 52, 86, 100], "static preset re-enables a paused, powered-off frame");
  shortcut(h, 26);
  h.state.canvasColor = [80, 90, 100];
  render(h);
  assert.deepEqual(pixel(h), [80, 90, 100, 100], "preset selection also releases pause");
  shortcut(h, 48);
  shortcut(h, 54);
  assert.deepEqual(pixel(h), [18, 52, 86, 100], "next preset also re-enables lighting");
  assertOnlyDriverMode(h);
});

await test("USB recovery retains power, brightness, preset and held-key state until a real release", async () => {
  const fault = { enabled: false, op: 0x1a, sub: 2, kind: "missing", permanent: true };
  const h = await harness({ forced: "#123456", fault });
  globalThis.LightingMode = "Canvas";
  initialize(h);
  shortcut(h, 32);
  shortcut(h, 56);
  shortcut(h, 56);
  shortcut(h, 48);
  assert.deepEqual(pixel(h), [0, 0, 0, 80]);
  fault.enabled = true;
  render(h);
  assert.ok(h.state.logs.some(line => line.includes("recovery scheduled")));
  fault.enabled = false;
  render(h, 1000);
  assertInitialized(h, 2);
  assert.deepEqual(pixel(h), [0, 0, 0, 80], "reinitialization does not reset software lighting settings");
  physicalKeys(h, [0, 48]);
  assert.deepEqual(pixel(h), [0, 0, 0, 80], "a key held across a transient USB failure is not retriggered");
  shortcut(h, 48);
  assert.deepEqual(pixel(h), [18, 52, 86, 80], "a real release/new press restores the retained static preset");
  assertOnlyDriverMode(h);
  h.plugin.Shutdown();
  initialize(h);
  assert.deepEqual(pixel(h), [10, 20, 30, 100], "a new Initialize restores sync, full brightness and enabled lighting");
  physicalKeys(h, [0, 48]);
  assert.deepEqual(pixel(h), [0, 0, 0, 100], "a new Initialize clears the prior held bitmap");
});

await test("a rejected key-report enable ACK prevents readiness and recovers after backoff", async () => {
  const fault = { enabled: true, op: 0x15, sub: 3, kind: "nak", permanent: true };
  const h = await harness({ fault });
  initialize(h);
  assertInitialized(h, 0);
  assert.equal(h.state.writes.some(p => p[1] === 0x1a), false, "initialization stops before RGB if keyboard reporting was rejected");
  assert.equal(h.state.writes.filter(p => p[1] === 0x15 && p[2] === 3).length, 2, "negative enable ACK is retried once");
  fault.enabled = false;
  render(h, 1000);
  assertInitialized(h);
  assert.equal(h.state.pauses.length, 1);
});

for (const kind of ["missing", "corrupt", "short", "unrelated", "nak"]) {
  await test("retries a single " + kind + " RGB response", async () => {
    const fault = { enabled: false, op: 0x1a, sub: 2, kind, permanent: false };
    const h = await harness({ fault });
    initialize(h);
    const commits = h.state.writes.filter(p => p[1] === 0x1a && p[2] === 2).length;
    fault.enabled = true;
    h.state.now += 50;
    h.plugin.Render();
    assert.equal(h.state.writes.filter(p => p[1] === 0x1a && p[2] === 2).length - commits, 2);
    assert.equal(h.state.logs.some(line => line.includes("recovery scheduled")), false, "second attempt recovers the response");
  });
}

for (const reportId of [false, true]) {
  await test("persistent missing response recovers after backoff, report ID " + reportId, async () => {
    const fault = { enabled: false, op: 0x1a, sub: 2, kind: "missing", permanent: true };
    const h = await harness({ reportId, fault });
    initialize(h);
    assertInitialized(h);
    fault.enabled = true;
    h.state.now += 50;
    h.plugin.Render();
    assert.ok(h.state.logs.some(line => line.includes("recovery scheduled")));
    const before = h.state.writes.length;
    h.state.now += 999;
    h.plugin.Render();
    assert.equal(h.state.writes.length, before, "no retry storm during backoff");
    fault.enabled = false;
    h.state.now++;
    h.plugin.Render();
    assertInitialized(h, 2);
    h.state.now += 50;
    h.plugin.Render();
    assert.ok(h.state.writes.length > before);
  });
}

await test("a valid negative RGB ACK triggers recovery instead of permanent silence", async () => {
  const fault = { enabled: false, op: 0x1a, sub: 2, kind: "nak", permanent: true };
  const h = await harness({ fault });
  initialize(h);
  fault.enabled = true;
  h.state.now += 50;
  h.plugin.Render();
  assert.ok(h.state.logs.some(line => line.includes("recovery scheduled")));
  fault.enabled = false;
  h.state.now += 1000;
  h.plugin.Render();
  assertInitialized(h, 2);
});

await test("a failed initial RGB commit stays unready and retries after backoff without another startup pause", async () => {
  const fault = { enabled: true, op: 0x1a, sub: 2, kind: "missing", permanent: true };
  const h = await harness({ forced: "#00ff40", fault });
  initialize(h);
  assertInitialized(h, 0);
  assert.ok(h.state.logs.some(line => line.includes("recovery scheduled")));
  const before = h.state.writes.length;
  h.state.now += 999;
  h.plugin.Render();
  assert.equal(h.state.writes.length, before, "initial failure respects backoff");
  fault.enabled = false;
  h.state.now++;
  h.plugin.Render();
  assertInitialized(h);
  assert.equal(h.state.pauses.length, 1, "recovery does not block for another two seconds");
  const frame = bufferFromWrites(h.state.writes, 0x1a, 1, 528);
  assert.deepEqual(frame.slice(0, 4), [0, 255, 64, 100]);
});

for (const kind of ["short", "corrupt"]) {
  await test("invalid " + kind + " model reply cannot authorize any RAM writes", async () => {
    const fault = { enabled: true, op: 1, sub: 8, kind, permanent: true };
    const h = await harness({ fault });
    initialize(h);
    assert.equal(h.state.writes.every(p => p[1] === 1), true);
    assertInitialized(h, 0);
    h.plugin.Shutdown();
    assert.equal(h.state.writes.every(p => p[1] === 1), true, "shutdown must not restore a device never configured");
  });
}

await test("another model is blocked, including shutdown, until a new connection", async () => {
  const h = await harness({ model: 12345 });
  initialize(h);
  assertInitialized(h, 0);
  assert.equal(h.state.writes.length, 1);
  h.state.now += 10000;
  h.plugin.Render();
  assert.equal(h.state.writes.length, 1);
  h.plugin.Shutdown();
  assert.equal(h.state.writes.length, 1, "wrong model receives no mutating command");
});

await test("shutdown restores base mode, cancels retries and a new connection reinitializes", async () => {
  const fault = { enabled: false, op: 0x1a, sub: 2, kind: "missing", permanent: true };
  const h = await harness({ fault });
  initialize(h);
  fault.enabled = true;
  h.state.now += 50;
  h.plugin.Render();
  h.plugin.Shutdown();
  assert.equal(h.state.writes.at(-1)[1], 0x0b);
  assert.equal(h.state.writes.at(-1)[2], 1);
  const end = h.state.writes.length;
  h.state.now += 5000;
  h.plugin.Render();
  assert.equal(h.state.writes.length, end, "shutdown disables pending recovery");
  fault.enabled = false;
  initialize(h);
  assertInitialized(h, 2);
});

console.log(`All ${passed} protocol and lifecycle tests passed.`);
