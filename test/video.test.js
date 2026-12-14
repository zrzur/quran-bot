// Quran videos and social publishing (proposal 0039), without FFmpeg or the network
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { loadImage } from "@napi-rs/canvas";
import { renderVideoText, renderVideoShade, VIDEO_WIDTH, VIDEO_HEIGHT } from "../src/cards.js";
import { caption, ffmpegArgs, timeline, VIDEO_RECITERS } from "../src/video.js";
import { bestFile, pickCoverr, pickPixabay, pickVideo, pixabayFile, THEMES } from "../src/footage.js";
import { Instagram, TikTok, YouTube, platforms, publishEverywhere } from "../src/social.js";

test("video layers: 9:16, transparent, every language", async () => {
  const shade = await loadImage(renderVideoShade());
  assert.deepEqual([shade.width, shade.height], [VIDEO_WIDTH, VIDEO_HEIGHT]);
  for (const lang of ["ar", "en", "de", "fr", "es", "ru", "zh-Hans"]) {
    const png = renderVideoText({ lang, main: "أَلَمۡ نَشۡرَحۡ لَكَ صَدۡرَكَ ﴿١﴾", sub: lang === "ar" ? null : "meaning", ref: "Ash-Sharh 94:1", brand: "Zrzur · Quran" });
    assert.equal(png.subarray(1, 4).toString(), "PNG", lang);
  }
  // a very long ayah gets smaller, never fails
  assert.ok(renderVideoText({ main: "ٱللَّهُ ".repeat(300), sub: "x ".repeat(400) }).length > 1000);
});

test("video timing and the FFmpeg command", () => {
  const times = timeline([3.5, 4, 2.25]);
  assert.deepEqual(times.map((t) => [t.start, t.end]), [[0.6, 4.1], [4.1, 8.1], [8.1, 10.35]]);
  const args = ffmpegArgs({
    background: "bg.mp4", still: false, shade: "s.png", texts: ["t1.png", "t2.png", "t3.png"], audios: ["a1.mp3", "a2.mp3", "a3.mp3"], times, total: 11.75, out: "o.mp4",
  });
  const graph = args[args.indexOf("-filter_complex") + 1];
  // the footage loops and its own sound is never used
  assert.ok(args.includes("-stream_loop"));
  assert.ok(!graph.includes("[0:a]"));
  assert.ok(graph.includes("[5:a][6:a][7:a]concat=n=3"));
  assert.ok(graph.includes("between(t,4.100,8.100)"), "each ayah shows while it is recited");
  assert.ok(graph.includes("zoompan"), "the camera moves in");
  assert.ok(graph.includes("loudnorm=I=-14"), "loudness for phones");
  assert.deepEqual(args.slice(args.indexOf("-map"), args.indexOf("-map") + 4), ["-map", "[vout]", "-map", "[aout]"]);
  const still = ffmpegArgs({ background: "p.jpg", still: true, shade: "s.png", texts: ["t.png"], audios: ["a.mp3"], times: timeline([2]), total: 4, out: "o.mp4" });
  assert.ok(still.includes("-loop") && !still.includes("-stream_loop"));
  // a 12 s clip under a 30 s video: three copies, blended, no jump back to the start
  const short = ffmpegArgs({ background: "c.mp4", still: false, clipSeconds: 12, shade: "s.png", texts: ["t.png"], audios: ["a.mp3"], times: timeline([25]), total: 30, out: "o.mp4" });
  const g = short[short.indexOf("-filter_complex") + 1];
  assert.equal(short.filter((x) => x === "c.mp4").length, 3);
  assert.equal((g.match(/xfade/g) ?? []).length, 2);
  assert.ok(!short.includes("-stream_loop"));
  assert.ok(Object.keys(VIDEO_RECITERS).every((k) => k.startsWith("ar.")));
});

test("captions and footage choice", () => {
  const quran = {
    text: () => "أَلَمۡ نَشۡرَحۡ لَكَ صَدۡرَكَ",
    translation: (lang) => (lang === "ar" ? null : { text: "Did We not expand for you your breast?" }),
  };
  const en = caption(quran, 94, 1, 8, "ar.alafasy", "en");
  assert.match(en, /94:1-8/);
  assert.match(en, /مشاري العفاسي/);
  assert.match(en, /#Quran/);
  assert.ok(!caption(quran, 94, 1, 1, "ar.alafasy", "ar").includes("Did We"));
  const file = (width, height) => ({ file_type: "video/mp4", width, height, link: `https://x/${width}` });
  assert.equal(bestFile({ video_files: [file(2160, 3840), file(1080, 1920), file(540, 960)] }).width, 1080);
  const videos = [
    { id: 1, duration: 5, url: "https://www.pexels.com/video/fog-1/", video_files: [file(1080, 1920)] },
    { id: 2, duration: 20, url: "https://www.pexels.com/video/woman-walking-in-forest-2/", video_files: [file(1080, 1920)] },
    { id: 3, duration: 20, url: "https://www.pexels.com/video/misty-mountains-3/", video_files: [file(1080, 1920)] },
  ];
  assert.equal(pickVideo(videos).id, 3, "long enough, no people");
  assert.equal(pickVideo(videos, { avoid: new Set([3]) }), null);
  assert.ok(THEMES.length >= 10);
  const hits = [
    { id: 7, duration: 30, tags: "mountains, fog, nature", videos: { large: { url: "https://x/l", width: 1920, height: 1080 }, small: { url: "https://x/s", width: 640, height: 360 } } },
    { id: 8, duration: 30, tags: "woman, mountains", videos: { large: { url: "https://x/l2", width: 1920, height: 1080 } } },
  ];
  assert.equal(pixabayFile(hits[0]).width, 1920);
  // the 4K file of a landscape clip, which still fills the portrait frame; a portrait 1080x1920 one
  const four = { videos: { large: { url: "l", width: 3840, height: 2160 }, medium: { url: "m", width: 2560, height: 1440 }, small: { url: "s", width: 1920, height: 1080 } } };
  assert.equal(pixabayFile(four).width, 3840);
  const tall = { videos: { large: { url: "l", width: 2160, height: 3840 }, small: { url: "s", width: 1080, height: 1920 } } };
  assert.equal(pixabayFile(tall).width, 1080);
  assert.equal(pickPixabay(hits).id, 7, "no people");
  const cov = [
    { id: "a", duration: 20, title: "Misty mountains at dawn", tags: ["fog"], is_vertical: true, urls: { mp4: "https://x/a" } },
    { id: "b", duration: 20, title: "Hiker on a ridge", tags: ["mountain"], is_vertical: true, urls: { mp4: "https://x/b" } },
    { id: "c", duration: 20, title: "Forest", tags: [], is_vertical: true, is_ai_generated: true, urls: { mp4: "https://x/c" } },
    { id: "d", duration: 6, title: "Lake", tags: [], is_vertical: true, urls: { mp4: "https://x/d" } },
    { id: "e", duration: 20, title: "Land covered in snow", description: "An aerial shot of a ski slope", tags: ["mountains"], is_vertical: true, urls: { mp4: "https://x/e" } },
  ];
  assert.equal(pickCoverr(cov).id, "a", "no people, no AI, long enough");
});

/** A fake network: answers in order, records the requests */
function fakeFetch(answers) {
  const calls = [];
  const fn = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    const a = answers.shift();
    if (!a) throw new Error(`unexpected request ${url}`);
    return new Response(a.body === undefined ? "" : JSON.stringify(a.body), { status: a.status ?? 200, headers: a.headers ?? {} });
  };
  fn.calls = calls;
  return fn;
}

test("publishing: YouTube, TikTok and Instagram requests", async () => {
  const dir = mkdtempSync(join(tmpdir(), "qb-social-"));
  const file = join(dir, "v.mp4");
  writeFileSync(file, Buffer.alloc(1234, 1));
  try {
    assert.deepEqual(platforms({}), [], "nothing is on without keys");

    const yt = fakeFetch([
      { body: { access_token: "A" } },
      { body: {}, headers: { location: "https://upload.example/session" } },
      { body: { id: "vid1" } },
    ]);
    const y = new YouTube({ clientId: "c", clientSecret: "s", refreshToken: "r", fetchImpl: yt });
    assert.deepEqual(await y.publish({ file, title: "Ash-Sharh #Shorts", description: "d" }), { id: "vid1", url: "https://youtube.com/shorts/vid1" });
    assert.equal(JSON.parse(yt.calls[1].init.body).status.privacyStatus, "private");
    assert.equal(yt.calls[2].init.method, "PUT");

    let saved = "r0";
    const tt = fakeFetch([
      { body: { access_token: "T", refresh_token: "r1" } },
      { body: { data: { privacy_level_options: ["SELF_ONLY"] }, error: { code: "ok" } } },
      { body: { data: { publish_id: "p1", upload_url: "https://up.tiktok/x" }, error: { code: "ok" } } },
      { body: {} },
      { body: { data: { status: "PUBLISH_COMPLETE" }, error: { code: "ok" } } },
    ]);
    const t = new TikTok({ clientKey: "k", clientSecret: "s", refreshToken: "r", privacy: "PUBLIC_TO_EVERYONE", tokens: { get: () => saved, set: (v) => (saved = v) }, fetchImpl: tt, pollMs: 0 });
    assert.deepEqual(await t.publish({ file, caption: "c" }), { id: "p1", privacy: "SELF_ONLY" }, "an unaudited app posts privately");
    assert.equal(saved, "r1", "the new refresh token is kept");
    assert.equal(tt.calls[3].init.headers["Content-Range"], "bytes 0-1233/1234");

    const ig = fakeFetch([
      { body: { id: "c1", uri: "https://rupload.facebook.com/x" } },
      { body: { success: true } },
      { body: { status_code: "FINISHED" } },
      { body: { id: "m1" } },
    ]);
    const i = new Instagram({ userId: "u", token: "tok", fetchImpl: ig, pollMs: 0 });
    assert.deepEqual(await i.publish({ file, caption: "c" }), { id: "m1" });
    assert.match(ig.calls[1].url, /rupload\.facebook\.com\/ig-api-upload\/v24.0\/c1/);
    assert.equal(ig.calls[1].init.headers.file_size, "1234");

    // one platform failing does not stop the others
    const bad = { name: "tiktok", publish: async () => { throw new Error("down"); } };
    const good = { name: "instagram", publish: async () => ({ id: "m2" }) };
    const results = await publishEverywhere([bad, good], { file, caption: "c", title: "t" });
    assert.deepEqual(results.map((r) => r.ok), [false, true]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("night footage: a lamp or a car may be in it, people and animals never", async () => {
  const { pickCoverr, NIGHT_THEMES } = await import("../src/footage.js");
  const hit = (id, title, tags) => ({ id, duration: 20, urls: { mp4: "u" }, title, tags, max_height: 1080 });
  const woman = hit("w", "Brunette woman smoking outside in the rain", ["umbrella"]);
  const lamp = hit("l", "Snowfall under a street lamp", ["snow", "night", "lamp", "car"]);
  const birds = hit("b", "Birds in the rain at night", ["birds", "rain", "night"]);
  const sky = hit("s", "Milky Way over a lake", ["night", "star"]);
  assert.equal(pickCoverr([birds], { night: true }), null);
  assert.equal(pickCoverr([sky], { night: true }), null); // no rain or snow
  assert.equal(pickCoverr([woman], { night: true }), null);
  assert.equal(pickCoverr([lamp], { night: true })?.id, "l");
  assert.equal(pickCoverr([lamp]), null); // the day style keeps out anything man-made
  assert.ok(NIGHT_THEMES.length >= 6);
});

test("a video's bitrate keeps it under Zrzur's 20 MB", async () => {
  const { videoKbps, MAX_BYTES } = await import("../src/video.js");
  for (const s of [10, 30, 60]) assert.ok(((videoKbps(s) + 192) * 1000 * s) / 8 < MAX_BYTES, `${s} s`);
  assert.equal(videoKbps(5), 8000);
});

test("sky and nature scenes: nature only, nothing built; light ones dimmed under the words", async () => {
  const { fitsStyle, pickPixabay } = await import("../src/footage.js");
  const { dimFor } = await import("../src/video.js");
  assert.ok(fitsStyle("milky way, stars, night sky, mountains", "scene"));
  assert.ok(fitsStyle("sunset, clouds, timelapse", "scene"));
  assert.ok(!fitsStyle("city, skyline, sunset", "scene"));
  assert.ok(!fitsStyle("ocean, boat, waves", "scene"));
  assert.ok(!fitsStyle("woman, beach, sunset", "scene"));
  assert.ok(!fitsStyle("earth, planet, space, stars", "scene"));
  assert.ok(fitsStyle("rain, night, street lamp", true), "the night rain still fits");
  assert.equal(dimFor(null), 0);
  assert.equal(dimFor(0.25), 0);
  assert.ok(dimFor(0.6) > 0.3 && dimFor(0.9) === 0.5);
  // the best liked are taken
  const file = { url: "u", width: 3840, height: 2160 };
  const hits = Array.from({ length: 100 }, (_, i) => ({ id: i, duration: 20, tags: "clouds, sunset", likes: i, videos: { large: file } }));
  for (let k = 0; k < 20; k++) assert.ok(pickPixabay(hits, { night: "scene" }).likes >= 40);
});

test("Makkah and Madinah: the real places only, no close faces", async () => {
  const { fitsStyle } = await import("../src/footage.js");
  assert.ok(fitsStyle("Mecca, Saudi Arabia, Masjid al-Haram, Kaaba, pilgrim, crowd, aerial view", "holy"));
  assert.ok(fitsStyle("Medina, Prophet's Mosque, green dome, minaret", "holy"));
  assert.ok(!fitsStyle("Essaouira, Morocco, medina, alley", "holy"));
  assert.ok(!fitsStyle("Dubai, skyline, tower, sunset", "holy"));
  assert.ok(!fitsStyle("Mecca, woman, prayer, close-up", "holy"));
});
