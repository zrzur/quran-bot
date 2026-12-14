// Make one Quran video from the command line (proposal 0039):
//
//   node src/video-cli.js --surah 94 --from 1 --to 8 --bg assets/photos/sea.jpg --out out.mp4
//
// --bg takes a video (footage), an image, or "auto" (nature footage from Pexels or Pixabay with
// their keys, else a photo; --theme e.g. "misty mountains"); --reciter one of VIDEO_RECITERS (ar.alafasy);
// --style night (rain or snow at night, a few small words at a time); --brand the name under each ayah (zrzur.com; --brand none for nothing). The caption is written next to the video.
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Quran } from "./quran.js";
import { makeVideo } from "./video.js";
import { Footage, HOLY_THEMES, NIGHT_THEMES, SCENE_THEMES } from "./footage.js";
import { fileURLToPath } from "node:url";

const opts = {};
const argv = process.argv.slice(2);
for (let k = 0; k < argv.length; k++) {
  if (argv[k].startsWith("--")) opts[argv[k].slice(2)] = argv[k + 1]?.startsWith("--") || argv[k + 1] === undefined ? true : argv[++k];
}
if (!opts.surah || !opts.bg || !opts.out) {
  console.error("usage: node src/video-cli.js --surah N --from A [--to B] --bg FILE --out FILE.mp4 [--lang ar] [--reciter ar.alafasy] [--brand TEXT]");
  process.exit(2);
}
const log = { info: (m) => console.log(m), warn: (m) => console.warn(m), error: (m) => console.error(m) };
const quran = new Quran({ cacheDir: join(process.env.QURAN_DATA_DIR ?? "./data", "cache"), log });
await quran.load();
let background = opts.bg;
let still = /\.(jpe?g|png|webp)$/i.test(background);
let credit = null;
let light = null;
if (background === "auto") {
  // downloaded clips are kept (FOOTAGE_DIR, else the data folder)
  const dir = process.env.FOOTAGE_DIR ?? join(process.env.QURAN_DATA_DIR ?? "./data", "footage");
  const footage = new Footage({ dir, assets: fileURLToPath(new URL("../assets/", import.meta.url)), log });
  const pick = await footage.pick(typeof opts.theme === "string" ? { theme: opts.theme }
    : opts.style === "night" ? { theme: [...NIGHT_THEMES, ...SCENE_THEMES][Math.floor(Math.random() * (NIGHT_THEMES.length + SCENE_THEMES.length))] } : {});
  ({ file: background, still, credit } = pick);
  light = pick.light ?? null;
  console.log(`background: ${pick.credit ?? pick.theme}`);
}
const result = await makeVideo({
  quran,
  surah: Number(opts.surah),
  from: Number(opts.from ?? 1),
  to: Number(opts.to ?? opts.from ?? 1),
  reciter: opts.reciter ?? "ar.alafasy",
  background,
  still,
  light,
  lang: opts.lang ?? "ar",
  style: opts.style === "night" ? "night" : "day",
  brand: opts.brand === "none" ? null : typeof opts.brand === "string" ? opts.brand : "zrzur.com",
  work: join(tmpdir(), `quran-video-${process.pid}`),
  out: opts.out,
  log,
});
// the footage's source is named in the caption (Coverr asks for it)
await writeFile(opts.out.replace(/\.mp4$/i, ".txt"), `${result.caption}${credit ? `\n${credit}` : ""}\n`);
console.log(`done: ${result.file}, ${result.seconds.toFixed(1)} s, ayahs ${result.surah}:${result.from}-${result.to}`);
