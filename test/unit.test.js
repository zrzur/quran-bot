import { test } from "node:test";
import assert from "node:assert/strict";
import { applyVolume } from "../src/player.js";
import { reciterFor, surahUrl, RECITER_IDS } from "../src/reciters.js";
import { CMD, LANGS, localizations, pickLang, surahName, t } from "../src/i18n.js";
import { SURAHS } from "../src/surahs.js";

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
});

test("114 surahs, seven languages everywhere", () => {
  assert.equal(SURAHS.length, 114);
  assert.equal(surahName(1, "ar"), "الفاتحة");
  assert.equal(surahName(36, "en"), "Ya-Sin");
  for (const [ar, latin] of SURAHS) assert.doesNotMatch(ar + latin, /[­​-‏⁠﻿]/);
  for (const [k, v] of Object.entries(CMD)) assert.equal(v.length, 7, k);
  for (const lang of LANGS) assert.ok(t("now", lang, { surah: "x", n: 1, reciter: "y", value: 80 }).includes("x"));
  assert.equal(Object.keys(localizations("quran")).length, 6);
  assert.equal(pickLang("zh-CN"), "zh-Hans");
  assert.equal(pickLang("ar-SY"), "ar");
  assert.equal(pickLang("tr"), "en");
});
