// Make one Quran video from the command line (proposal 0039):
//
//   node src/video-cli.js --surah 94 --from 1 --to 8 --bg assets/photos/sea.jpg --lang en --out out.mp4
//
// --bg takes a video (footage), an image, or "auto" (nature footage from Pexels or Pixabay with
// their keys, else a photo; --theme e.g. "misty mountains"); --reciter one of VIDEO_RECITERS (ar.alafasy);
// --brand the channel's name, small under each ayah. The caption is written next to the video.
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Quran } from "./quran.js";
import { makeVideo } from "./video.js";
import { Footage } from "./footage.js";
import { fileURLToPath } from "node:url";

const opts = {};
const argv = process.argv.slice(2);
for (let k = 0; k < argv.length; k++) {
  if (argv[k].startsWith("--")) opts[argv[k].slice(2)] = argv[k + 1]?.startsWith("--") || argv[k + 1] === undefined ? true : argv[++k];
}
if (!opts.surah || !opts.bg || !opts.out) {
  console.error("usage: node src/video-cli.js --surah N --from A [--to B] --bg FILE --out FILE.mp4 [--lang en] [--reciter ar.alafasy] [--brand TEXT]");
  process.exit(2);
}
const log = { info: (m) => console.log(m), warn: (m) => console.warn(m), error: (m) => console.error(m) };
const quran = new Quran({ cacheDir: join(process.env.QURAN_DATA_DIR ?? "./data", "cache"), log });
await quran.load();
let background = opts.bg;
let still = /\.(jpe?g|png|webp)$/i.test(background);
if (background === "auto") {
  const footage = new Footage({ dir: join(process.env.QURAN_DATA_DIR ?? "./data", "footage"), assets: fileURLToPath(new URL("../assets/", import.meta.url)), log });
  const pick = await footage.pick(typeof opts.theme === "string" ? { theme: opts.theme } : {});
  ({ file: background, still } = pick);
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
  lang: opts.lang ?? "en",
  brand: typeof opts.brand === "string" ? opts.brand : null,
  work: join(tmpdir(), `quran-video-${process.pid}`),
  out: opts.out,
  log,
});
await writeFile(opts.out.replace(/\.mp4$/i, ".txt"), `${result.caption}\n`);
console.log(`done: ${result.file}, ${result.seconds.toFixed(1)} s, ayahs ${result.surah}:${result.from}-${result.to}`);
