// Quran videos for social media (proposal 0039): nature footage or a photo, the camera pushing in
// slowly, the footage's own sound dropped and a recitation in its place, each ayah written on the
// video while it is recited. 1080x1920 (9:16), 30 fps, H.264 and AAC: TikTok, Reels and Shorts.
// FFmpeg does the work (installed in the Docker image).
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { NIGHT_BAND, NIGHT_LINES, NIGHT_SIZE, renderNightText, renderVideoShade, renderVideoText, SCREEN_SIZE, typeset, VIDEO_HEIGHT, VIDEO_WIDTH, videoScreens } from "./cards.js";
import { surahName } from "./i18n.js";

/** Recitations with one mp3 per ayah on cdn.islamic.network */
export const VIDEO_RECITERS = {
  "ar.alafasy": "مشاري العفاسي",
  "ar.husarymujawwad": "محمود خليل الحصري",
  "ar.minshawimujawwad": "محمد صديق المنشاوي",
  "ar.abdulbasitmurattal": "عبد الباسط عبد الصمد",
  "ar.mahermuaiqly": "ماهر المعيقلي",
};
const FPS = 30;
const FADE = 0.45; // seconds each ayah takes to appear and to go
const ZOOM = 0.07; // how far the camera pushes in over the whole video
const BLEND = 1.2; // seconds a short clip takes to blend into its next copy
/**
 * The night look (Maher, 2026-12-14: "colours that suit social media"): the grain of dark
 * footage calmed, deeper blacks, cool shadows and warm lamplight (the film look of the
 * reference clips), a little more colour, then a fine sharpen.
 */
export const NIGHT_GRADE = [
  "hqdn3d=1.2:1.2:5:5",
  "eq=contrast=1.08:saturation=1.12:gamma=0.97",
  "colorbalance=rs=-0.03:bs=0.05:rh=0.05:gh=0.02:bh=-0.04",
  "unsharp=5:5:0.55:3:3:0",
].join(",");

/** Run a program; reject with the end of its error output */
function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err = (err + d).slice(-4000)));
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? resolve(out) : reject(new Error(`${cmd} exited ${code}: ${err.trim().split("\n").slice(-3).join(" | ")}`))));
  });
}

/** Seconds of an audio or video file */
export async function duration(file, ffprobe = "ffprobe") {
  const out = await run(ffprobe, ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", file]);
  const s = Number.parseFloat(out);
  if (!Number.isFinite(s)) throw new Error(`no duration for ${file}`);
  return s;
}

/** Where each ayah starts and ends on the video's clock, with a lead-in before the first */
export function timeline(durations, leadIn = 0.6) {
  let t = leadIn;
  return durations.map((d) => {
    const item = { start: t, end: t + d };
    t += d;
    return item;
  });
}

/**
 * The FFmpeg arguments: the background moving in, the fixed shade, the ayah texts in turn,
 * the recitation in sequence, nothing of the footage's sound.
 */
export function ffmpegArgs({ background, still, clipSeconds = null, shade, texts, audios, times, total, out, style = "day" }) {
  const night = style === "night";
  const args = ["-y", "-hide_banner", "-loglevel", "error"];
  // a clip shorter than the video plays again and again, each time blending into the next, so
  // there is no jump back to its start
  const copies = !still && clipSeconds && clipSeconds < total ? Math.ceil((total - BLEND) / (clipSeconds - BLEND)) : 1;
  // 0: the background, long enough for the whole video
  if (still) args.push("-loop", "1", "-framerate", String(FPS), "-t", total.toFixed(2), "-i", background);
  else if (copies > 1) args.push("-i", background);
  else args.push("-stream_loop", "-1", "-t", total.toFixed(2), "-i", background);
  // 1: the shade
  args.push("-loop", "1", "-framerate", String(FPS), "-t", total.toFixed(2), "-i", shade);
  // 2..: the ayah texts, each as long as its recitation
  for (const [k, file] of texts.entries()) {
    args.push("-loop", "1", "-framerate", String(FPS), "-t", (times[k].end - times[k].start).toFixed(3), "-i", file);
  }
  const firstAudio = 2 + texts.length;
  for (const file of audios) args.push("-i", file);
  // the further copies of the clip, after the sound (so the sound's input numbers stay put)
  const firstCopy = firstAudio + audios.length;
  for (let k = 1; k < copies; k++) args.push("-i", background);

  const frames = Math.round(total * FPS);
  // cover the frame at twice the size, then push in slowly: zooming a large picture keeps it smooth
  // the night style has no push-in (the footage moves by itself, as in the reference clips), so
  // the frame's own size is enough; the push-in (zoompan, one core) needs twice the frame
  const [cw, ch] = night ? [VIDEO_WIDTH, VIDEO_HEIGHT] : [VIDEO_WIDTH * 2, VIDEO_HEIGHT * 2];
  const cover = `scale=${cw}:${ch}:force_original_aspect_ratio=increase:flags=lanczos,crop=${cw}:${ch},setsar=1,fps=${FPS},format=yuv420p`;
  const filters = [];
  let source = "[0:v]";
  if (copies > 1) {
    const inputs = [0, ...Array.from({ length: copies - 1 }, (_, k) => firstCopy + k)];
    for (const [k, n] of inputs.entries()) filters.push(`[${n}:v]${cover},trim=0:${clipSeconds.toFixed(3)},setpts=PTS-STARTPTS[c${k}]`);
    let chain = "c0";
    for (let k = 1; k < copies; k++) {
      filters.push(`[${chain}][c${k}]xfade=transition=fade:duration=${BLEND}:offset=${(k * (clipSeconds - BLEND)).toFixed(3)}[x${k}]`);
      chain = `x${k}`;
    }
    filters.push(`[${chain}]trim=0:${total.toFixed(2)},setpts=PTS-STARTPTS[clip]`);
    source = "[clip]";
  } else {
    filters.push(`[0:v]${cover}[clip]`);
    source = "[clip]";
  }
  filters.push(
    `${source}${night ? "" : `zoompan=z='1+${ZOOM}*on/${frames}':d=1:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=${VIDEO_WIDTH}x${VIDEO_HEIGHT}:fps=${FPS},`}` +
      `${night ? NIGHT_GRADE : "unsharp=5:5:0.4,eq=saturation=0.92"},format=yuv420p[bg]`,
    `[bg][1:v]overlay=format=auto[v0]`,
  );
  let last = "v0";
  for (const [k, t] of times.entries()) {
    const d = t.end - t.start;
    filters.push(
      `[${2 + k}:v]format=rgba,fade=t=in:st=0:d=${FADE}:alpha=1,fade=t=out:st=${Math.max(0, d - FADE).toFixed(3)}:d=${FADE}:alpha=1,setpts=PTS-STARTPTS+${t.start.toFixed(3)}/TB[t${k}]`,
      `[${last}][t${k}]overlay=x=0:y=${night ? NIGHT_BAND.top : 0}:enable='between(t,${t.start.toFixed(3)},${t.end.toFixed(3)})':eof_action=pass[v${k + 1}]`,
    );
    last = `v${k + 1}`;
  }
  filters.push(`[${last}]fade=t=in:st=0:d=0.6,fade=t=out:st=${(total - 0.8).toFixed(2)}:d=0.8,format=yuv420p[vout]`);
  const lead = Math.round(times[0].start * 1000);
  filters.push(
    `${audios.map((_, k) => `[${firstAudio + k}:a]`).join("")}concat=n=${audios.length}:v=0:a=1,` +
      `adelay=${lead}|${lead},apad,atrim=0:${total.toFixed(2)},afade=t=out:st=${(total - 0.8).toFixed(2)}:d=0.8,` +
      `loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[aout]`,
  );
  args.push(
    "-filter_complex", filters.join(";"),
    "-map", "[vout]", "-map", "[aout]",
    "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-maxrate", `${videoKbps(total)}k`, "-bufsize", `${videoKbps(total)}k`, "-profile:v", "high", "-level", "4.2",
    "-pix_fmt", "yuv420p", "-r", String(FPS), "-g", String(FPS * 2), "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
    "-c:a", "aac", "-b:a", "192k", "-ac", "2",
    "-movflags", "+faststart", "-t", total.toFixed(2), out,
  );
  return args;
}

/**
 * Make one video.
 * @param quran       a loaded Quran
 * @param surah, from, to  the passage; ayahs past `maxSeconds` of recitation are left out
 * @param reciter     a key of VIDEO_RECITERS
 * @param background  a video file (footage) or an image (with still: true)
 * @param lang        the language of the meaning under each ayah ("ar": none)
 * @param brand       the site's name, small under each ayah's reference (zrzur.com), or none
 * @returns { file, seconds, surah, from, to, caption }
 */
export async function makeVideo({
  quran, surah, from, to = from, reciter = "ar.alafasy", background, still = false, lang = "ar", brand = "zrzur.com", style = "day", light = null,
  work, out, maxSeconds = 58, ffmpeg = "ffmpeg", ffprobe = "ffprobe", fetchImpl = fetch, log = console,
}) {
  if (!quran.valid(surah, from) || !quran.valid(surah, to) || to < from) throw new Error(`no such passage ${surah}:${from}-${to}`);
  if (!VIDEO_RECITERS[reciter]) throw new Error(`unknown reciter ${reciter}`);
  await mkdir(work, { recursive: true });

  // the recitation, ayah by ayah, as long as it fits
  const audios = [];
  const durations = [];
  let last = from;
  for (let a = from; a <= to; a++) {
    const file = join(work, `${surah}-${a}-${reciter}.mp3`);
    // not every reciter is there at every quality (al-Minshawi only at 64, Abdul Basit at 192
    // and 64): the best there is
    let res = null;
    for (const kbps of [128, 192, 64]) {
      res = await fetchImpl(`https://cdn.islamic.network/quran/audio/${kbps}/${reciter}/${quran.globalNumber(surah, a)}.mp3`);
      if (res.ok) break;
    }
    if (!res.ok) throw new Error(`recitation ${surah}:${a}: HTTP ${res.status}`);
    await writeFile(file, Buffer.from(await res.arrayBuffer()));
    const d = await duration(file, ffprobe);
    if (audios.length && durations.reduce((x, y) => x + y, 0) + d > maxSeconds) break;
    audios.push(file);
    durations.push(d);
    last = a;
  }
  const times = timeline(durations);
  const total = times.at(-1).end + 1.4;

  // the layers
  const shade = join(work, "shade.png");
  await writeFile(shade, renderVideoShade(style, { brand, lang, dim: dimFor(light) }));
  // each ayah on one screen, a long one on a few in turn (at most three lines each), each screen
  // shown for its share of the recitation
  const texts = [];
  const shown = [];
  for (let k = 0; k < audios.length; k++) {
    const a = from + k;
    // "سورة الشرح · ٥"; another language only on request ("Ash-Sharh · 94:5")
    const ref = lang === "ar" ? `سورة ${surahName(surah, "ar")} · ${arabicDigits(a)}` : `${surahName(surah, lang).replace(/'/g, "’")} · ${surah}:${a}`;
    // the ayah ends in the mushaf's circle with its number
    // the night style: a few words at a time, one line, no circle (the brackets frame them)
    const screens = style === "night"
      ? videoScreens(quran.text(surah, a).replace(/^۞\s*/, ""), { size: NIGHT_SIZE, lines: NIGHT_LINES, width: 860 })
      : videoScreens(`${quran.text(surah, a).replace(/^۞\s*/, "")} ۝${arabicDigits(a)}`);
    // the meaning stays under each of the ayah's screens in the night style (it is small)
    const tr = lang === "ar" || (screens.length > 1 && style !== "night") ? null : quran.translation(lang, surah, a);
    const weights = screens.map((s) => s.replace(/[ً-ٰٟۖ-ۭ\s]/g, "").length);
    const sum = weights.reduce((x, y) => x + y, 0);
    let at = times[k].start;
    for (const [n, main] of screens.entries()) {
      const file = join(work, `text-${a}-${n}.png`);
      await writeFile(file, style === "night"
        ? renderNightText({ lang, main, sub: tr?.text ?? null })
        : renderVideoText({ lang, main, sub: tr?.text ?? null, ref, brand, maxSize: SCREEN_SIZE }));
      const end = n === screens.length - 1 ? times[k].end : at + (times[k].end - times[k].start) * (weights[n] / sum);
      texts.push(file);
      shown.push({ start: at, end });
      at = end;
    }
  }

  let clipSeconds = still ? null : await duration(background, ffprobe).catch(() => null);
  log.info?.(`video ${surah}:${from}-${last}, ${total.toFixed(1)} s, ${reciter}`);
  // a large clip (4K) is brought to the working size once, without sound; a clip shorter than
  // the video is otherwise decoded at full size once for each of its copies
  let source = background;
  if (!still) {
    const [cw, ch] = style === "night" ? [VIDEO_WIDTH, VIDEO_HEIGHT] : [VIDEO_WIDTH * 2, VIDEO_HEIGHT * 2];
    source = join(work, "clip.mp4");
    await run(ffmpeg, [
      "-y", "-hide_banner", "-loglevel", "error", "-i", background, "-an", "-t", String(Math.ceil(total) + 2),
      "-vf", `scale=${cw}:${ch}:force_original_aspect_ratio=increase:flags=lanczos,crop=${cw}:${ch},setsar=1,fps=${FPS},format=yuv420p`,
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "12", source,
    ]);
    clipSeconds = await duration(source, ffprobe).catch(() => clipSeconds);
  }
  await run(ffmpeg, ffmpegArgs({ background: source, still, clipSeconds, shade, texts, audios, times: shown, total, out, style }));
  return { file: out, seconds: total, surah, from, to: last, reciter, style, caption: caption(quran, surah, from, last, reciter, lang) };
}

/** Cut a text at a word, not inside one */
const short = (text, max) => (text.length <= max ? text : `${text.slice(0, text.lastIndexOf(" ", max - 1))}…`);

const arabicDigits = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);

/** How much to dim a scene of this lightness under white words: none up to 0.3, at most 0.5 */
export const dimFor = (light) => (light == null ? 0 : Math.max(0, Math.min(0.5, (light - 0.3) * 1.25)));

/** Zrzur takes files up to 20 MB: a video is kept under 19 MB whatever its length */
export const MAX_BYTES = 19_000_000;
export const videoKbps = (seconds) => Math.max(1200, Math.min(8000, Math.floor(((MAX_BYTES * 8) / Math.max(1, seconds) / 1000 - 192) * 0.9)));

/**
 * The same post for each platform, ready to copy (Maher, 2026-12-14: one set a day for TikTok,
 * Instagram and Facebook). TikTok: short, a few searchable tags; Instagram: the full caption
 * and at most five tags (its limit); Facebook: the ayah and the reference, few tags.
 */
export function platformCaptions(quran, surah, from, to, reciter, lang = "ar") {
  const words = quran.text(surah, from).replace(/^۞\s*/, "").split(" ");
  const short = `﴿${words.slice(0, 7).join(" ")}${words.length > 7 ? " …" : ""}﴾`;
  const ref = `سورة ${surahName(surah, "ar")} ${arabicDigits(from)}${from === to ? "" : `–${arabicDigits(to)}`}`;
  const meaning = lang !== "ar" ? quran.translation(lang, surah, from)?.text : null;
  const plain = (text) => text.split("\n#")[0].trim();
  return {
    // Vienna's tags too (Maher, 2026-12-14); Instagram takes five at most
    tiktok: [short, ref, "", "#قرآن #القرآن_الكريم #تلاوة #quran #islam #فيينا #Vienna #Wien"].join("\n"),
    instagram: [plain(caption(quran, surah, from, to, reciter, lang)), "", "#قرآن #القرآن_الكريم #quran #فيينا #Vienna"].join("\n"),
    facebook: [`﴿${quran.text(surah, from).replace(/^۞\s*/, "")}${from === to ? "" : " …"}﴾`, `${ref} · ${VIDEO_RECITERS[reciter]}`, ...(meaning ? ["", typeset(meaning)] : []), "", "#القرآن_الكريم #Quran #فيينا"].join("\n"),
  };
}

/** A post's text: the passage, the reciter, the meaning's first words, a few hashtags */
export function caption(quran, surah, from, to, reciter, lang = "en") {
  const range = from === to ? `${from}` : `${from}-${to}`;
  const lines = [
    `﴿${quran.text(surah, from).split(" ").slice(0, 8).join(" ")}${quran.text(surah, from).split(" ").length > 8 ? " …" : ""}﴾`,
    `سورة ${surahName(surah, "ar")} ${arabicDigits(from)}${from === to ? "" : `–${arabicDigits(to)}`} · ${VIDEO_RECITERS[reciter]}`,
  ];
  if (lang !== "ar") {
    const tr = quran.translation(lang, surah, from)?.text;
    lines.push("", `${surahName(surah, lang)} ${surah}:${range}`);
    if (tr) lines.push(short(typeset(tr), 220));
  }
  lines.push("", "#قرآن #القرآن_الكريم #تلاوة #Quran #Islam #QuranRecitation");
  return lines.join("\n");
}
