import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFile, mkdtemp, stat } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Store } from "../src/db.js";
import { BOT, DailyVideos, dueSlot, localNow, shuffled, titleFor, videoConfig } from "../src/daily.js";
import { PASSAGES, passageId } from "../src/passages.js";

test("settings from the environment", () => {
  const c = videoConfig({ VIDEO_TIMES: "07:30, 20:00, 25:00", VIDEO_REVIEW_CHANNEL: "C1", VIDEO_REVIEWERS: "U1,U2", VIDEO_RECITERS: "ar.alafasy,nobody" });
  assert.deepEqual(c.times, ["07:30", "20:00"], "a wrong time is dropped");
  assert.equal(c.review, "C1");
  assert.deepEqual(c.reviewers, ["U1", "U2"]);
  assert.deepEqual(c.reciters, ["ar.alafasy"]);
  assert.equal(c.brand, "zrzur.com");
  assert.equal(c.auto, false, "publishing without review only when asked");
  assert.equal(videoConfig({}).tz, "Asia/Riyadh");
});

test("the time slots", () => {
  // 17:05 UTC is 20:05 in Riyadh
  const now = localNow("Asia/Riyadh", new Date("2026-12-13T17:05:00Z"));
  assert.deepEqual(now, { day: "2026-12-13", minutes: 20 * 60 + 5 });
  assert.equal(dueSlot(["20:00"], now, []), "2026-12-13 20:00");
  assert.equal(dueSlot(["20:00"], now, ["2026-12-13 20:00"]), null, "once a day");
  assert.equal(dueSlot(["21:00"], now, []), null, "not before its time");
  assert.equal(dueSlot(["09:00"], now, []), null, "not hours late");
});

test("the passages: whole, valid, each once in a round", () => {
  assert.ok(PASSAGES.length >= 40);
  for (const [s, a, b] of PASSAGES) assert.ok(s >= 1 && s <= 114 && a >= 1 && b >= a, passageId([s, a, b]));
  assert.equal(new Set(PASSAGES.map(passageId)).size, PASSAGES.length, "no passage twice");
  const order = shuffled(PASSAGES.length);
  assert.deepEqual([...order].sort((x, y) => x - y), PASSAGES.map((_, k) => k));
  assert.equal(titleFor(94, 5, 8, "ar.alafasy"), "Surah Ash-Sharh 94:5-8 · مشاري العفاسي #Shorts");
});

test("review buttons: only reviewers; publish goes to every platform and is recorded", async () => {
  const dir = await mkdtemp(join(tmpdir(), "daily-"));
  const file = join(dir, "v.mp4");
  await writeFile(file, "video");
  const store = new Store(":memory:");
  const sent = [];
  const client = { messages: { send: async (channel, m) => (sent.push({ channel, m }), { _id: "M2" }) } };
  const published = [];
  const platform = { name: "tiktok", publish: async (x) => (published.push(x), { id: "P1", privacy: "SELF_ONLY" }) };
  const daily = new DailyVideos({ client, store, quran: {}, footage: {}, platforms: [platform], work: dir, log: {},
    config: { ...videoConfig({ VIDEO_REVIEW_CHANNEL: "C1", VIDEO_REVIEWERS: "U1" }) } });
  store.set(BOT, "videos", { order: [], pos: 0, reciter: 0, done: [], history: [],
    pending: { abc: { id: "abc", file, surah: 94, from: 5, to: 8, reciter: "ar.alafasy", caption: "cap", title: "t", made: Date.now(), message: "M1" } } });

  const updates = [];
  const button = (user, id = "video:publish:abc") => ({ customId: id, user: { id: user }, message: { content: "x" },
    reply: async (m) => updates.push(["reply", m]), update: async (m) => updates.push(["update", m]) });
  await daily.onButton(button("U9"), () => true);
  assert.equal(updates[0][0], "reply", "not a reviewer");
  assert.equal(published.length, 0);

  await daily.onButton(button("U1"), () => false);
  assert.equal(published.length, 1);
  assert.equal(published[0].caption, "cap");
  assert.match(sent.at(-1).m.content, /tiktok: P1 \(خاص حتى يراجع تيك توك التطبيق\)/);
  const state = store.get(BOT, "videos");
  assert.equal(Object.keys(state.pending).length, 0);
  assert.equal(state.history[0].passage, "94:5-8");
  assert.equal(await stat(file).then(() => true, () => false), false, "the file goes once published");

  await daily.onButton(button("U1"), () => false);
  assert.match(updates.at(-1)[1].content, /لم يعد بانتظار المراجعة/, "a second press does nothing");
});

test("off until there is somewhere to send the video", () => {
  const off = new DailyVideos({ client: {}, store: new Store(":memory:"), quran: {}, footage: {}, platforms: [], work: ".", config: videoConfig({}) });
  assert.equal(off.enabled, false);
  const auto = new DailyVideos({ client: {}, store: new Store(":memory:"), quran: {}, footage: {}, platforms: [{ name: "x" }], work: ".", config: videoConfig({ VIDEO_AUTO_PUBLISH: "true" }) });
  assert.equal(auto.enabled, true);
});

test("a video every so many minutes, and the owner's clips made as long as they are", async () => {
  const c = videoConfig({ VIDEO_EVERY_MINUTES: "60", VIDEO_REVIEW_CHANNEL: "R" });
  assert.equal(c.every, 60);
  assert.equal(c.style, "night");
  assert.equal(videoConfig({ VIDEO_TIMES: "" , VIDEO_EVERY_MINUTES: "x" }).every, 0);
  let now = new Date("2026-12-14T03:00:00Z");
  const daily = new DailyVideos({ client: {}, store: new Store(":memory:"), quran: {}, footage: {}, platforms: [], work: ".", config: videoConfig({ VIDEO_TIMES: "", VIDEO_EVERY_MINUTES: "60", VIDEO_REVIEW_CHANNEL: "R", VIDEO_SET_TIME: "off" }), now: () => now, log: {} });
  assert.equal(daily.enabled, true, "on with only a pace");
  const runs = [];
  daily.run = async (reason, clip) => { runs.push([reason, clip?.seconds ?? null]); return null; };
  await daily.tick();
  await daily.tick();
  assert.deepEqual(runs, [["every", null]], "once, then not before the hour is up");
  now = new Date("2026-12-14T04:00:30Z");
  await daily.tick();
  assert.equal(runs.length, 2);
  daily.fromClip({ file: join(tmpdir(), "no-such-clip.mp4"), seconds: 17 });
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(runs.at(-1), ["clip", 17]);
});

test("ayahs of the season: the Hijri month's and winter's", async () => {
  const { hijriMonth, seasonal, MONTHLY, WINTER } = await import("../src/passages.js");
  const rajab = new Date("2026-12-14T12:00:00Z");
  assert.equal(hijriMonth(rajab), 7);
  const list = seasonal(rajab).map(passageId);
  assert.ok(list.includes("17:1"), "Al-Isra in Rajab");
  assert.ok(list.includes("30:48"), "rain in December");
  assert.ok(!seasonal(new Date("2027-06-14T12:00:00Z")).map(passageId).includes("30:48"), "no winter in June");
  for (const p of [...Object.values(MONTHLY).flat(), ...WINTER]) assert.ok(p[1] <= p[2] && p[0] >= 1 && p[0] <= 114);
});

test("the day's set: made once a day at its time, one video per posting time, captions per platform", async () => {
  const { setMessage } = await import("../src/daily.js");
  const c = videoConfig({});
  assert.equal(c.setTime, "05:00");
  assert.deepEqual(c.postTimes, ["07:00", "13:00", "21:00"]);
  assert.equal(videoConfig({ VIDEO_SET_TIME: "off" }).setTime, null);
  let now = new Date("2026-12-14T01:00:00Z"); // 04:00 in Riyadh
  const daily = new DailyVideos({ client: {}, store: new Store(":memory:"), quran: {}, footage: {}, platforms: [], work: ".", config: videoConfig({ VIDEO_TIMES: "", VIDEO_REVIEW_CHANNEL: "R" }), now: () => now, log: {} });
  let sets = 0;
  daily.makeSet = async () => { sets += 1; return []; };
  daily.run = async () => null;
  await daily.tick();
  assert.equal(sets, 0, "not before 05:00");
  now = new Date("2026-12-14T02:10:00Z");
  await daily.tick();
  await daily.tick();
  assert.equal(sets, 1, "once a day");
  now = new Date("2026-12-15T02:10:00Z");
  await daily.tick();
  assert.equal(sets, 2, "and again the next day");
  daily.makeSet = async () => null; // busy with another video
  now = new Date("2026-12-16T02:10:00Z");
  await daily.tick();
  daily.makeSet = async () => { sets += 1; return []; };
  await daily.tick();
  assert.equal(sets, 3, "a busy minute does not skip the day");
  const text = setMessage({ slot: { n: 2, of: 3, time: "13:00" }, surah: 94, from: 5, to: 6, reciter: "ar.alafasy", seconds: 14.2 }, "ar",
    { tiktok: "T", instagram: "I", facebook: "F" });
  assert.match(text, /2 من 3 · انشره الساعة 13:00/);
  for (const name of ["TikTok", "Instagram", "Facebook"]) assert.ok(text.includes(`**${name}**`));
});
