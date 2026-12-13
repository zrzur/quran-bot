import { test } from "node:test";
import assert from "node:assert/strict";
import { Store } from "../src/db.js";
import { EMPTY_GRACE, Voices } from "../src/voices.js";

function setup({ members = ["H1", "H2"] } = {}) {
  const store = new Store(":memory:");
  const inRoom = new Map();
  let clock = 1_000_000;
  const started = [];
  const closed = [];
  const client = {
    members: { fetch: async (_s, id) => { if (!members.includes(id)) throw new Error("not a member"); return {}; } },
    channels: { setMemberPermissions: async () => {} },
  };
  const voices = new Voices({
    client, store, log: {},
    helpers: [{ id: "H1", name: "Quran 2", voice: "v1" }, { id: "H2", name: "Quran 3", voice: "v2" }, { id: "H3", name: "Quran 4", voice: "v3" }],
    voiceStates: () => inRoom,
    mainId: () => "MAIN",
    now: () => clock,
    appUrl: "https://app",
    makeStation: (o) => ({
      state: o.state,
      voice: o.voice,
      start: async (ch) => started.push([ch, o.voice]),
      close: async () => closed.push(o.state.channelId),
      onChange() {},
    }),
  });
  const join = (room, user) => { if (!inRoom.has(room)) inRoom.set(room, new Map()); inRoom.get(room).set(user, {}); };
  const leave = (room, user) => inRoom.get(room)?.delete(user);
  return { store, voices, started, closed, join, leave, tick: (ms) => { clock += ms; } };
}

test("a helper goes where someone listens, and leaves a minute after the room empties", async () => {
  const { voices, started, closed, join, leave, tick } = setup();
  voices.setRoom("S", "R1", "ondemand", "ar");
  await voices.balance("S");
  assert.deepEqual(started, [], "nobody listens: no helper");
  join("R1", "MAIN"); // our own bots are not listeners
  await voices.balance("S");
  assert.deepEqual(started, []);
  join("R1", "U1");
  await voices.balance("S");
  assert.deepEqual(started, [["R1", "v1"]]);
  leave("R1", "U1");
  await voices.balance("S");
  tick(EMPTY_GRACE - 1000);
  await voices.balance("S");
  assert.deepEqual(closed, [], "not before a minute");
  tick(2000);
  await voices.balance("S");
  assert.deepEqual(closed, ["R1"]);
  assert.equal(voices.stationIn("R1"), null);
});

test("each room its own helper; around-the-clock rooms first; only helpers in the server", async () => {
  const { voices, started, join } = setup({ members: ["H1", "H2"] });
  voices.setRoom("S", "A", "ondemand", "ar");
  voices.setRoom("S", "B", "ondemand", "en");
  voices.setRoom("S", "EN", "always", "en");
  join("A", "U1");
  join("B", "U2");
  await voices.balance("S");
  // two helpers in the server: the always room and one listening room
  assert.equal(started.length, 2);
  assert.deepEqual(started[0], ["EN", "v1"]);
  assert.equal(new Set(started.map((s) => s[1])).size, 2, "never one helper in two rooms");
  assert.equal(voices.roomOf("S", "en").channelId, "EN");
  // the third helper is not in the server: its link is offered
  assert.deepEqual(await voices.missing("S"), [{ name: "Quran 4", url: "https://app/bot/H3" }]);
});

test("a room no longer wanted frees its helper at once", async () => {
  const { voices, closed } = setup();
  voices.setRoom("S", "EN", "always", "en");
  await voices.balance("S");
  assert.ok(voices.stationIn("EN"));
  voices.setRoom("S", "EN", null);
  await voices.balance("S");
  assert.deepEqual(closed, ["EN"]);
});
