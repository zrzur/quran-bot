import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Store } from "../src/db.js";
import { buildHome, LAYOUT } from "../src/home.js";
import { Submissions, videosOf } from "../src/submissions.js";
import { LANGS, t } from "../src/i18n.js";

function fakeClient() {
  const calls = [];
  const channels = [];
  let n = 0;
  const client = {
    calls,
    servers: {
      fetch: async () => ({ channels: [...channels], roles: client.rolesMade }),
      ensureCategory: async (_s, title) => (calls.push(["category", title]), `cat-${title}`),
    },
    rolesMade: {},
    roles: {
      create: async (_s, name) => { const id = `role${++n}`; client.rolesMade[id] = { name }; calls.push(["role", name]); return { id }; },
      edit: async () => {},
    },
    channels: {
      create: async (_s, o) => { const id = `ch${++n}`; channels.push(id); calls.push(["channel", o.name, o.type ?? "Text", o.category]); return { _id: id }; },
      setPermissions: async (id, who, allow, deny) => calls.push(["perm", id, who, allow, deny]),
      setMemberPermissions: async (id, who, allow) => calls.push(["member", id, who, allow]),
    },
    messages: { send: async (ch, m) => (calls.push(["send", ch, m]), { _id: `m${++n}` }) },
  };
  return client;
}

test("the home server is built once, its features switched on, and repaired later", async () => {
  const client = fakeClient();
  const store = new Store(":memory:");
  const started = [];
  const panels = { post: async (s, ch) => store.set(s, "panel", { channel: ch }) };
  const stationFor = () => ({ start: async (ch) => (started.push(ch), store.set("S", "voice", { channelId: ch })) });
  const home = await buildHome({ client, store, server: "S", me: "BOT", panels, stationFor, log: {}, owner: true });

  const rooms = LAYOUT.flatMap((g) => g.channels);
  assert.deepEqual(home.missing, []);
  assert.equal(client.calls.filter((c) => c[0] === "channel").length, rooms.length);
  assert.equal(Object.keys(home.channels).length, rooms.length);
  assert.ok(client.calls.some((c) => c[0] === "channel" && c[1] === "أرسل-فيديو"), "Arabic names first");
  assert.ok(client.calls.some((c) => c[0] === "channel" && c[2] === "Voice"));
  assert.equal(store.get("S", "lang"), "ar");
  assert.equal(store.get("S", "auto:ayat").channel, home.channels.ayat);
  assert.equal(store.get("S", "adhan").city, "Makkah");
  assert.deepEqual(store.get("S", "submissions"), { inbox: home.channels.inbox, review: home.channels.subReview, gallery: home.channels.gallery, reviewRole: home.role, perDay: 3 });
  assert.deepEqual(started, [home.channels.voice]);
  assert.equal(store.get("S", "panel").channel, home.channels.panel);
  // the staff rooms are hidden from everyone but the reviewers
  const hidden = client.calls.filter((c) => c[0] === "perm" && c[2] === "default" && c[4] === 1048576).map((c) => c[1]);
  assert.deepEqual(hidden.sort(), [home.channels.dailyReview, home.channels.subReview].sort());
  const welcome = client.calls.find((c) => c[0] === "send" && c[1] === home.channels.welcome);
  assert.match(welcome[2].content, new RegExp(`<#${home.channels.inbox}>`));

  // a second start makes nothing new, and the welcome is not posted again
  const before = client.calls.length;
  await buildHome({ client, store, server: "S", me: "BOT", panels, stationFor, log: {}, owner: true });
  assert.equal(client.calls.slice(before).filter((c) => ["channel", "role", "send"].includes(c[0])).length, 0);
});

test("any server: the same setup in its language and city, without the bot's own review room", async () => {
  const client = fakeClient();
  const store = new Store(":memory:");
  const stationFor = () => ({ start: async () => {} });
  const home = await buildHome({ client, store, server: "T", me: "BOT", panels: { post: async () => {} }, stationFor, log: {}, lang: "de", city: "Berlin", country: "Germany" });
  assert.equal(home.channels.dailyReview, undefined);
  assert.equal(Object.keys(home.channels).length, LAYOUT.flatMap((g) => g.channels).length - 1);
  assert.ok(client.calls.some((c) => c[0] === "channel" && c[1] === "video-senden"));
  assert.equal(store.get("T", "adhan").city, "Berlin");
  assert.deepEqual(home.missing, []);
});

test("every new text in the seven languages", () => {
  const keys = ["serverDone", "serverPartial", "homeWelcome", "homeInboxTopic", "homeReviewerRole", "subGot", "subReady", "subApproved", "subRejected", "subLimit", "subFailed", "vidPublish", "vidApprove", "vidReject"];
  for (const key of keys) {
    for (const lang of LANGS) assert.notEqual(t(key, lang, {}), key, `${key} ${lang}`);
  }
  const names = new Set(LANGS.map((l) => t("homeWelcome", l)));
  assert.equal(names.size, LANGS.length, "each language its own welcome");
});

test("member videos: only videos in the inbox, a few a day, then review and the gallery", async () => {
  assert.equal(videosOf({ attachments: new Map([["a", { contentType: "video/mp4", name: "x.mp4" }], ["b", { contentType: "image/png", name: "y.png" }]]) }).length, 1);
  const dir = await mkdtemp(join(tmpdir(), "sub-"));
  const store = new Store(":memory:");
  store.set("S", "submissions", { inbox: "IN", review: "REV", gallery: "GAL", reviewRole: "R", perDay: 2 });
  const sent = [];
  const client = { messages: { send: async (ch, m) => (sent.push([ch, m]), { _id: "M" }) } };
  const subs = new Submissions({ client, store, quran: {}, work: dir, log: {}, langOf: () => "ar", canManage: () => false });
  // no queue work in this test
  subs.running = true;

  const msg = (id, ch = "IN", files = [{ contentType: "video/mp4", name: "c.mp4", size: 1000, url: "u" }]) =>
    ({ id, guildId: "S", channelId: ch, author: { id: "U1" }, attachments: new Map(files.map((f, k) => [String(k), f])) });
  await subs.onMessage(msg("1", "OTHER"));
  assert.equal(sent.length, 0, "not the inbox");
  await subs.onMessage(msg("2"));
  await subs.onMessage(msg("3"));
  await subs.onMessage(msg("4"));
  assert.equal(subs.queue.length, 2, "two a day");
  assert.match(sent.at(-1)[1].content, /يمكنك إرسال 2 فيديوهات/);
  await subs.onMessage({ ...msg("5"), author: { id: "U2" }, attachments: new Map([["0", { contentType: "video/mp4", name: "big.mp4", size: 500 * 2 ** 20, url: "u" }]]) });
  assert.match(sent.at(-1)[1].content, /كبير جداً/);

  // a made video waiting for review
  const { mkdir } = await import("node:fs/promises");
  await mkdir(join(dir, "sub-2"), { recursive: true });
  const file = join(dir, "sub-2", "v.mp4");
  await writeFile(file, "video");
  store.set("S", "subpending", { 2: { server: "S", channel: "IN", message: "2", user: "U1", file, surah: 94, from: 5, to: 8, caption: "﴿…﴾\nسورة الشرح\n\n#قرآن", made: Date.now(), passage: "94:5-8" } });
  const answers = [];
  const button = (roles) => ({ customId: "sub:ok:2", serverId: "S", user: { id: "MOD" }, member: { roles }, message: { content: "x" },
    reply: async (m) => answers.push(["reply", m]), update: async (m) => answers.push(["update", m]) });
  await subs.onButton(button([]));
  assert.equal(answers[0][0], "reply", "not a reviewer");
  await subs.onButton(button(["R"]));
  const gallery = sent.find(([ch]) => ch === "GAL");
  assert.ok(gallery, "posted in the gallery");
  assert.match(gallery[1].content, /تصوير <@U1>/);
  assert.ok(!gallery[1].content.includes("#قرآن"), "no hashtags in the server");
  assert.equal(gallery[1].files.length, 1);
  assert.equal(Object.keys(store.get("S", "subpending")).length, 0);
  assert.equal(await stat(file).then(() => true, () => false), false, "the files go");
});

test("every command and option of the bot has its description", async () => {
  const { readFile } = await import("node:fs/promises");
  const { CMD } = await import("../src/i18n.js");
  const src = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  const keys = [
    ...[...src.matchAll(/\b(?:sub|auto)\("[^"]+", "(\w+)"/g)].map((m) => m[1]),
    ...[...src.matchAll(/\bopt\("\w+", "[^"]+", "(\w+)"/g)].map((m) => m[1]),
    ...[...src.matchAll(/\.\.\.d\("(\w+)"\)/g)].map((m) => m[1]),
  ];
  assert.ok(keys.length > 40);
  for (const key of keys) assert.ok(CMD[key]?.length === 7, `CMD.${key}`);
});

test("the scene of a clip picks its ayahs: night, water, green, mountains", async () => {
  const { themeOf, measure } = await import("../src/scene.js");
  const { THEMED } = await import("../src/passages.js");
  const frame = (top, bottom) => {
    const raw = Buffer.alloc(32 * 56 * 3);
    for (let p = 0; p < 32 * 56; p++) raw.set(Math.floor(p / 32) < 28 ? top : bottom, p * 3);
    return raw;
  };
  assert.equal(themeOf(measure(frame([10, 12, 20], [5, 5, 8]))), "night");
  assert.equal(themeOf(measure(frame([150, 190, 230], [20, 80, 160]))), "water");
  assert.equal(themeOf(measure(frame([160, 200, 235], [40, 120, 40]))), "green");
  assert.equal(themeOf(measure(frame([140, 180, 220], [140, 100, 70]))), "mountains");
  for (const list of Object.values(THEMED)) assert.ok(list.length >= 4);
});
