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
  bytes[2] = [0x01, 0x1a].includes(bytes[0]) ? 1 : 0;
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

async function harness({ reportId = true, model = 656801884, fault = null, forced = null } = {}) {
  const state = { now: 10000, writes: [], logs: [], clears: 0, current: [], currentFault: null, faultWrites: 0 };
  Date.now = () => state.now;
  delete globalThis.LightingMode;
  delete globalThis.forcedColor;
  if (forced !== null) {
    globalThis.LightingMode = "Forced";
    globalThis.forcedColor = forced;
  }
  globalThis.device = {
    clearReadBuffer() { state.clears++; },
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
      if (state.currentFault === "missing") return [];
      let bytes = response(state.current, model);
      if (state.currentFault === "nak") { bytes[2] = 0; seal(bytes); }
      if (state.currentFault === "corrupt") bytes[8] ^= 0x40;
      if (state.currentFault === "short") bytes = bytes.slice(0, 12);
      if (state.currentFault === "unrelated") { bytes[0] = 0x18; seal(bytes); }
      return reportId ? [0, ...bytes] : bytes;
    },
    color() { return [10, 20, 30]; },
    log(message) { state.logs.push(String(message)); }
  };
  const url = "data:text/javascript;base64," + Buffer.from(source).toString("base64") + "#test-" + importSequence++;
  const plugin = await import(url);
  return { plugin, state, fault };
}

function initialize(h) {
  h.plugin.Initialize();
  h.plugin.Render();
  assert.equal(h.state.writes.length, 0, "no traffic before USB startup delay");
  h.state.now += 1999;
  h.plugin.Render();
  assert.equal(h.state.writes.length, 0, "startup delay is two seconds");
  h.state.now++;
  h.plugin.Render();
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
  }
}

await test("USB startup, valid CRC replies, mode/config zero status and LED exports", async () => {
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
  assert.ok(h.state.writes.some(p => p[1] === 0x0b && p[2] === 5));
});

await test("Fn arrows/F1-F12 are sent as complete RAM tables", async () => {
  const h = await harness();
  initialize(h);
  const normal = bufferFromWrites(h.state.writes, 0x16, 1, 448);
  const fn = bufferFromWrites(h.state.writes, 0x16, 2, 448);
  assert.equal(normal.length, 448);
  assert.equal(fn.length, 448);
  assert.equal(uint32(normal, 8), 0x02000040, "normal Right Alt remains a modifier");
  for (const [index, value] of [[61, 0x02005200], [7, 0x02005200], [8, 0x02005000], [1, 0x02005100], [6, 0x02004f00]]) {
    assert.equal(uint32(fn, index), value, "Fn navigation mapping at logical slot " + index);
  }
  for (const [i, index] of [36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 51, 52].entries()) {
    assert.equal(uint32(fn, index), (0x02000000 | ((0x3a + i) << 8)) >>> 0);
  }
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

await test("Forced color produces RGB bytes without reading the Canvas", async () => {
  const h = await harness({ forced: "#1234ab" });
  globalThis.device.color = () => { throw new Error("Canvas must not be sampled in Forced mode"); };
  initialize(h);
  h.state.now += 50;
  h.plugin.Render();
  const frame = bufferFromWrites(h.state.writes, 0x1a, 1, 528);
  assert.deepEqual(frame.slice(0, 4), [0x12, 0x34, 0xab, 100]);
});

for (const kind of ["missing", "corrupt", "short", "unrelated", "nak"]) {
  await test("retries a single " + kind + " RGB response", async () => {
    const fault = { enabled: false, op: 0x1a, sub: 2, kind, permanent: false };
    const h = await harness({ fault });
    initialize(h);
    fault.enabled = true;
    h.state.now += 50;
    h.plugin.Render();
    assert.equal(h.state.writes.filter(p => p[1] === 0x1a && p[2] === 2).length, 2);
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
  h.plugin.Initialize();
  h.state.now += 2000;
  h.plugin.Render();
  assertInitialized(h, 2);
});

console.log(`All ${passed} protocol and lifecycle tests passed.`);
