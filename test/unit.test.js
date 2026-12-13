import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyVolume } from "../src/player.js";
import { reciterFor, surahUrl, RECITER_IDS, knownReciter, hasSurah } from "../src/reciters.js";
import { CMD, LANGS, MESSAGES, interval, localizations, pickLang, surahName, t } from "../src/i18n.js";
import { SURAHS } from "../src/surahs.js";
import { Store } from "../src/db.js";
import { Quran, normalizeArabic } from "../src/quran.js";
import { PrayerTimes, localParts, minutes } from "../src/prayer.js";
import { normalizeState } from "../src/station.js";
import { makeQuestion } from "../src/quiz.js";
import { panelView, findSurah } from "../src/panel.js";
import { HEIGHT, PHOTOS, WIDTH, balance, photoFor, render, uiFont, wrap } from "../src/cards.js";
import { createCanvas } from "@napi-rs/canvas";
import { isFriday, KHUTBAH_RADIO } from "../src/scheduler.js";
import { azkarTitle, AZKAR_TITLES } from "../src/azkar-titles.js";
import { NAME_MEANINGS, nameMeaning } from "../src/names-meanings.js";
import { METHODS, methodName } from "../src/prayer.js";
import { azkarView, duasView, jumuahView } from "../src/views.js";
import { ayahView, mushafView, searchView, remember, tasbihView, helpView } from "../src/views.js";

test("volume scales and clips", () => {
  assert.deepEqual([...applyVolume(Int16Array.from([1000, -1000]), 50)], [500, -500]);
  assert.deepEqual([...applyVolume(Int16Array.from([1000]), 0)], [0]);
  assert.deepEqual([...applyVolume(Int16Array.from([32767]), 100)], [32767]);
});

test("surah urls and rotation", () => {
  assert.equal(surahUrl("alafasy", 1), "https://cdn.mp3quran.net/audio/mishary-alafasy/r1/001.mp3");
  assert.equal(surahUrl("yasser", 114).slice(-7), "114.mp3");
  assert.equal(reciterFor("rotate", 1), RECITER_IDS[0]);
  assert.equal(reciterFor("rotate", 2), RECITER_IDS[1]);
  assert.equal(reciterFor("nobody", 5), RECITER_IDS[0]);
  assert.ok(knownReciter("rotate") && knownReciter("maher") && !knownReciter("m99999"));
  assert.ok(hasSurah("alafasy", 114));
});

test("114 surahs, seven languages everywhere", () => {
  assert.equal(SURAHS.length, 114);
  assert.equal(surahName(1, "ar"), "الفاتحة");
  assert.equal(surahName(36, "en"), "Ya-Sin");
  for (const [ar, latin] of SURAHS) assert.doesNotMatch(ar + latin, /[­​-‏⁠﻿]/);
  for (const [k, v] of Object.entries(CMD)) {
    assert.equal(v.length, 7, k);
    for (const s of v) assert.ok(s.length >= 1 && s.length <= 100, `${k}: ${s}`);
  }
  const holes = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
  for (const [k, v] of Object.entries(MESSAGES)) {
    assert.equal(v.length, 7, k);
    // every language keeps the same {placeholders}
    for (const s of v) assert.equal(holes(s), holes(v[0]), `${k}: ${s}`);
  }
  for (const lang of LANGS) assert.ok(t("now", lang, { surah: "x", n: 1, reciter: "y", value: 80 }).includes("x"));
  assert.equal(Object.keys(localizations("quran")).length, 6);
  assert.equal(pickLang("zh-CN"), "zh-Hans");
  assert.equal(pickLang("ar-SY"), "ar");
  assert.equal(pickLang("tr"), "en");
  assert.equal(interval(120, "en"), "2 hours");
  assert.equal(interval(30, "ar"), "30 دقيقة");
});

test("settings and points are kept per server", () => {
  const store = new Store(":memory:");
  store.set("s1", "lang", "de");
  store.patch("s1", "auto:azkar", { channel: "c1", every: 60 });
  store.patch("s1", "auto:azkar", { last: 5 });
  assert.equal(store.get("s1", "lang"), "de");
  assert.equal(store.get("s2", "lang", "ar"), "ar");
  assert.deepEqual(store.get("s1", "auto:azkar"), { channel: "c1", every: 60, last: 5 });
  assert.equal(store.all("auto:azkar").length, 1);
  store.addPoints("s1", "u1", 1);
  store.addPoints("s1", "u1", 2);
  store.addPoints("s1", "u2", 1);
  assert.deepEqual({ ...store.points("s1", "u1") }, { points: 3, rank: 1 });
  assert.deepEqual({ ...store.points("s1", "u2") }, { points: 1, rank: 2 });
  assert.deepEqual({ ...store.points("s2", "u1") }, { points: 0, rank: null });
  assert.equal(store.top("s1")[0].user, "u1");
  store.delete("s1", "lang");
  assert.equal(store.get("s1", "lang"), null);
  store.close();
});

test("saved voice state is cleaned", () => {
  const s = normalizeState({ surah: 999, volume: -5, reciter: "ghost", radio: "r-none", channelId: "c" });
  assert.equal(s.surah, 114);
  assert.equal(s.volume, 0);
  assert.equal(s.reciter, "alafasy");
  assert.equal(s.radio, null);
  assert.equal(s.channelId, "c");
});

test("Arabic search ignores diacritics and letter forms", () => {
  assert.equal(normalizeArabic("ٱلرَّحْمَٰنِ"), "الرحمن");
  assert.equal(normalizeArabic("إِيَّاكَ"), "اياك");
  assert.equal(normalizeArabic("رَحْمَةً"), "رحمه");
});

test("prayer clock helpers", () => {
  assert.equal(minutes("05:07"), 307);
  assert.equal(minutes("18:36 (+03)"), 1116);
  const at = new Date("2026-12-13T02:30:00Z");
  assert.deepEqual(localParts("Asia/Riyadh", at), { day: "2026-12-13", time: "05:30" });
  const result = { timezone: "Asia/Riyadh", timings: { Fajr: "05:05", Sunrise: "06:28", Dhuhr: "11:47", Asr: "14:46", Maghrib: "17:06", Isha: "18:36" } };
  assert.deepEqual(PrayerTimes.next(result, at), { name: "Dhuhr", time: "11:47", inMinutes: 377 });
  assert.equal(PrayerTimes.next(result, new Date("2026-12-13T20:00:00Z")).name, "Fajr");
});

// A made-up Quran with the real number of ayahs per surah, so lookups work offline
const COUNTS = [7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135, 112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12, 12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6];

function fakeFetch() {
  return async (url) => {
    const id = url.split("/").pop();
    let n = 0;
    const surahs = COUNTS.map((c, s) => ({
      number: s + 1, name: `سُورَةُ ${SURAHS[s][0]}`, englishName: SURAHS[s][1], englishNameTranslation: "",
      revelationType: s % 3 ? "Meccan" : "Medinan",
      ayahs: Array.from({ length: c }, (_, a) => {
        n++;
        return {
          number: n, numberInSurah: a + 1, juz: 1 + Math.floor((n - 1) / 208), page: 1 + Math.floor(((n - 1) * 604) / 6236),
          hizbQuarter: 1, sajda: false,
          text: `${id.startsWith("quran") ? "كلمة" : id} ${s + 1} ${a + 1} ${"وهناك ".repeat(1 + (n % 9))}نص`,
        };
      }),
    }));
    return { ok: true, json: async () => ({ data: { surahs } }) };
  };
}

test("Quran lookups, search, mushaf, views and quiz", async () => {
  const dir = mkdtempSync(join(tmpdir(), "quran-test-"));
  try {
    const quran = await new Quran({ cacheDir: dir, log: {}, fetchImpl: fakeFetch() }).load();
    assert.ok(quran.ready);
    assert.equal(quran.pageStart.length, 604);
    assert.equal(quran.globalNumber(2, 1), 8);
    assert.deepEqual(quran.fromGlobal(8), { surah: 2, ayah: 1 });
    assert.deepEqual(quran.step(1, 7, 1), { surah: 2, ayah: 1 });
    assert.equal(quran.step(1, 1, -1), null);
    assert.ok(quran.valid(2, 286) && !quran.valid(2, 287) && !quran.valid(115, 1));
    assert.equal(quran.translation("ar", 1, 1), null);
    assert.match(quran.translation("de", 1, 1).text, /^de\.bubenheim/);
    assert.equal(quran.search("en.sahih 2 255 ", "en").total, 1);
    assert.equal(quran.search("x", "en").total, 0);
    assert.ok(quran.surahsOnPage(1).includes(1));
    assert.ok(quran.surahsOnPage(604).includes(114));
    assert.ok(decodeURIComponent(quran.ayahImage(2, 255)).endsWith("cdn.islamic.network/quran/images/high-resolution/2_255.png"));

    const ids = (view) => view.components.flatMap((r) => r.toJSON().components.map((c) => c.custom_id).filter(Boolean));
    for (const lang of LANGS) {
      for (const [s, a] of [[1, 1], [2, 255], [114, 6]]) {
        const view = ayahView(quran, s, a, lang, "f");
        const embed = view.embeds[0].toJSON();
        assert.ok(embed.title && embed.description.length <= 4096);
        assert.equal(new Set(ids(view)).size, ids(view).length, "custom ids are unique in a message");
      }
      for (const page of [1, 2, 603, 604]) {
        const view = mushafView(quran, page, lang);
        assert.equal(new Set(ids(view)).size, ids(view).length);
      }
      assert.ok(tasbihView(0, 0, 33, lang).embeds[0].toJSON().description);
      assert.equal(helpView(lang).embeds[0].toJSON().fields.length, 5);
    }
    const key = remember("كلمة", "ar", quran.search("كلمة", "ar"));
    assert.equal(searchView(quran, key, 1, "ar").embeds[0].toJSON().fields.length, 5);

    for (const kind of ["surah", "complete", "count", "place", "order"]) {
      for (let k = 0; k < 20; k++) {
        const q = makeQuestion(quran, "en", kind);
        assert.ok(q.answer >= 0 && q.answer < q.choices.length, kind);
        assert.equal(new Set(q.choices).size, q.choices.length, kind);
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("live panel: surah lookup and the panel in every language", async () => {
  for (const [q, n] of [["36", 36], ["٣٦", 36], ["يس", 36], ["سورة الكهف", 18], ["Kahf", 18], ["hud", 11], ["yaseen", 36], ["سورة ياسين", 36], ["كهف", 18], ["تبارك", 67], ["0", null], ["115", null], ["zzz", null]]) {
    assert.equal(findSurah(q), n, q);
  }
  const dir = mkdtempSync(join(tmpdir(), "quran-panel-"));
  try {
    const quran = await new Quran({ cacheDir: dir, log: {}, fetchImpl: fakeFetch() }).load();
    const playing = { state: { ...normalizeState({ channelId: "V1", surah: 114 }) }, since: Date.now() - 60000, currentReciter: "alafasy" };
    const stopped = { state: { ...normalizeState({ channelId: "V1", enabled: false }) }, since: null, currentReciter: "alafasy" };
    for (const lang of LANGS) {
      for (const station of [playing, stopped, null]) {
        const view = panelView({ station, quran, lang, everyone: false, serverId: "S", appUrl: "https://app.example" });
        const json = JSON.parse(JSON.stringify(view));
        assert.ok(json.embeds[0].title && json.embeds[0].description);
        assert.ok(json.components.length === 3, lang);
        const ids = json.components.flatMap((r) => r.components).map((c) => c.custom_id ?? c.customId).filter(Boolean);
        assert.equal(new Set(ids).size, ids.length, "unique ids");
        assert.ok(ids.every((id) => id.length <= 100));
        const text = JSON.stringify(json);
        assert.ok(!text.includes("undefined") && !text.includes("{"+"ayahs}"), `${lang}: ${text.slice(0, 200)}`);
      }
    }
    // after the last surah the panel says the first comes next, as the khatma loops
    const ar = JSON.stringify(panelView({ station: playing, quran, lang: "ar", serverId: "S", appUrl: "https://a" }));
    assert.ok(ar.includes(surahName(1, "ar")));
    assert.ok(!ar.includes("<t:"), "no time formatted by the reader's app");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("one language at a time: azkar, names, methods", () => {
  const chapter = { id: 28, ar: "أذكار النوم", en: "What to say before sleeping" };
  const items = [{ ar: "بِاسْمِكَ رَبِّي وَضَعْتُ جَنْبِي", en: "In Your name my Lord, I lie down", repeat: 1, audio: "https://x/a.mp3" }];
  assert.equal(Object.keys(AZKAR_TITLES).length, 132);
  for (const row of Object.values(AZKAR_TITLES)) assert.equal(row.length, 6);
  for (let n = 1; n <= 99; n++) assert.equal(NAME_MEANINGS[n]?.length, 6, `name ${n}`);
  for (const m of METHODS) assert.equal(m.names.length, 7);
  for (const lang of LANGS) {
    const text = JSON.stringify(azkarView(chapter, items, 0, lang));
    // the English meaning only for English, the English title never outside English
    assert.equal(text.includes(items[0].en), lang === "en", lang);
    if (lang !== "en") assert.ok(!text.includes(chapter.en), lang);
    assert.ok(text.includes(azkarTitle(chapter, lang)), lang);
    assert.ok(methodName(4, lang));
    if (lang !== "ar") assert.ok(nameMeaning(1, lang));
  }
  assert.equal(azkarTitle(chapter, "de"), "Was man vor dem Schlafen sagt");
  assert.equal(nameMeaning(1, "ar"), null);
  // with a card the Arabic moves to the image and the embed keeps the rest
  const withCard = azkarView(chapter, items, 0, "ar", true);
  assert.ok(withCard.card.main && withCard.card.foot === "أذكار النوم");
  assert.ok(!JSON.stringify(withCard.embeds).includes(items[0].ar));
  assert.equal(azkarView(chapter, items, 0, "de", true).card.foot, azkarTitle(chapter, "de"));
});

const isJpeg = (b) => b[0] === 0xff && b[1] === 0xd8;

test("photo posts: text, adhan and Friday in every language", async () => {
  const { loadImage } = await import("@napi-rs/canvas");
  const dhikr = render({ lang: "ar", main: "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ ((قول))", badge: "×100", foot: "أذكار" });
  assert.ok(isJpeg(dhikr) && dhikr.length > 50000);
  const img = await loadImage(dhikr);
  assert.deepEqual([img.width, img.height], [WIDTH, HEIGHT]);
  // a very long text gets smaller, never fails
  assert.ok(isJpeg(render({ lang: "ar", main: "ذِكْرٌ ".repeat(600) })));
  for (const lang of LANGS) {
    assert.ok(isJpeg(render({ lang, main: "أَلَا بِذِكۡرِ ٱللَّهِ ﴿٢٨﴾", quran: true, sub: t("hourText", lang), ref: "Ar-Ra'd 13:28", foot: "Ar-Ra'd" })), lang);
    assert.ok(isJpeg(render({ kind: "adhan", lang, kicker: t("adhanKicker", lang), prayer: t("Asr", lang), prayerKey: "Asr", time: "14:38", place: "Damascus" })), lang);
    const items = ["jumuah1", "jumuah2", "jumuah3", "jumuah4", "jumuah5"].map((k) => t(k, lang));
    assert.ok(isJpeg(render({ kind: "list", lang, title: t("jumuahTitle", lang), subtitle: t("jumuahSub", lang), items, closing: t("jumuahClosing", lang) })), lang);
  }
  // the adhan follows the hour; other posts go round every photo
  assert.equal(photoFor({ prayerKey: "Isha" }), "stars");
  assert.ok(new Set(["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"].map((main) => photoFor({ main }))).size > 3);
  assert.ok(PHOTOS.every((name) => existsSync(join(import.meta.dirname, "..", "assets", "photos", `${name}.jpg`))));
  assert.match(uiFont("ar", 30), /Amiri/);
  assert.match(uiFont("zh-Hans", 30), /CJK/);
  // a Quran pause mark stays with the word before it
  const g = { measureText: (s) => ({ width: s.length * 10 }) };
  const lines = wrap(g, "رَبَّنَا لَا تُزِغْ قُلُوبَنَا ۚ وَهَبْ لَنَا", 130);
  assert.ok(lines.every((line) => !/^[ۖ-ۭ]/.test(line)), JSON.stringify(lines));
});

test("Friday: the day in a time zone, the views in one language", async () => {
  // 2026-12-11 is a Friday
  assert.match(KHUTBAH_RADIO, /^r[0-9]+$/, "radio ids in the catalogue start with r");
  assert.equal(isFriday("Asia/Riyadh", new Date("2026-12-11T09:00:00Z")), true);
  assert.equal(isFriday("Asia/Riyadh", new Date("2026-12-12T09:00:00Z")), false);
  // late Thursday in UTC is already Friday in Makkah
  assert.equal(isFriday("Asia/Riyadh", new Date("2026-12-10T22:30:00Z")), true);
  const quran = new Quran({ dataDir: join(tmpdir(), "qb-friday"), log: { info() {}, warn() {}, error() {} } });
  quran.info = () => ({ page: 293 });
  quran.text = () => "رَبَّنَآ ءَاتِنَا مِن لَّدُنكَ رَحۡمَةٗ";
  quran.translation = (lang) => ({ text: `meaning in ${lang}` });
  for (const lang of LANGS) {
    const sunan = jumuahView(quran, "sunan", lang, { kahfAudio: "https://example.org/018.mp3", time: "12:01", city: "Damascus" }, true);
    assert.equal(sunan.card.kind, "list");
    assert.equal(sunan.card.lang, lang);
    const kahf = jumuahView(quran, "kahf", lang, {}, true);
    assert.equal(kahf.card.quran, true);
    assert.equal(!!kahf.card.sub, lang !== "ar", "the meaning under the ayah, except in Arabic");
    const hour = jumuahView(quran, "hour", lang, {}, false);
    assert.ok(hour.embeds[0].toJSON().description.includes(t("hourText", lang)));
  }
});

test("commands stay under the 8000-character limit", () => {
  const size = (o) => {
    let n = (o.name ?? "").length + (o.description ?? "").length;
    for (const v of Object.values(o.description_localizations ?? {})) n += v.length;
    for (const c of o.choices ?? []) n += String(c.name).length + String(c.value).length + Object.values(c.name_localizations ?? {}).join("").length;
    for (const sub of o.options ?? []) n += size(sub);
    return n;
  };
  for (const key of ["jumuah", "jumuahShow", "jumuahSetup", "jumuahStop", "khutbah", "cityOpt"]) {
    assert.equal(CMD[key].length, 7, key);
    assert.ok(CMD[key].every(Boolean), key);
  }
  const jumuah = {
    name: "jumuah", description: CMD.jumuah[0], description_localizations: localizations("jumuah"),
    options: ["jumuahShow", "jumuahSetup", "jumuahStop", "channelText", "cityOpt", "country", "role", "khutbah", "private"].map((k) => ({ name: k, description: CMD[k][0], description_localizations: localizations(k) })),
  };
  assert.ok(size(jumuah) < 8000, `jumuah: ${size(jumuah)}`);
});

test("cards: even lines; the panel is text only", () => {
  const g = createCanvas(100, 100).getContext("2d");
  g.font = '40px "Amiri"';
  const text = "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ";
  const plain = wrap(g, text, 700);
  const even = balance(g, text, 700, plain);
  assert.equal(even.length, plain.length);
  assert.ok(even.at(-1).split(" ").length > 1, "no single word alone on the last line");
  const station = { state: { enabled: true, channelId: "V", surah: 18, reciter: "alafasy", volume: 80 }, currentReciter: "alafasy", live: null };
  for (const lang of LANGS) {
    const view = panelView({ station, quran: null, lang, everyone: false });
    assert.equal(view.card, undefined);
    assert.ok(view.embeds[0].toJSON().fields.length >= 3, lang);
  }
});

test("Quran lines: pause marks on their word, the name of Allah not split, breaks at pauses", async () => {
  const { wrap } = await import("../src/cards.js");
  const { createCanvas } = await import("@napi-rs/canvas");
  const g = createCanvas(10, 10).getContext("2d");
  g.font = '64px "Scheherazade New"';
  const ayah = "ٱلَّذِينَ ءَامَنُوا۟ وَتَطْمَئِنُّ قُلُوبُهُم بِذِكْرِ ٱللَّهِ ۗ أَلَا بِذِكْرِ ٱللَّهِ تَطْمَئِنُّ ٱلْقُلُوبُ \u06DD٢٨";
  const lines = wrap(g, ayah, 860);
  assert.ok(lines.every((l) => !/^ٱللَّهِ/.test(l)), "never starts a line with ٱللَّهِ");
  assert.ok(lines.some((l) => l.endsWith("ٱللَّهِۗ")), "a line ends at the pause");
  assert.ok(!lines.join(" ").includes(" ۗ"), "the mark is on its word");
  assert.ok(lines.at(-1).endsWith("\u06DD٢٨"));
});
