// Make one Quran video from the command line (proposal 0039):
//
//   node src/video-cli.js --surah 94 --from 1 --to 8 --bg assets/photos/sea.jpg --lang en --out out.mp4
//
// --bg takes a video (footage) or an image; --reciter one of VIDEO_RECITERS (ar.alafasy);
// --top a small line at the top (the channel's name). The caption is written next to the video.
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Quran } from "./quran.js";
import { makeVideo } from "./video.js";

const opts = {};
const argv = process.argv.slice(2);
for (let k = 0; k < argv.length; k++) {
  if (argv[k].startsWith("--")) opts[argv[k].slice(2)] = argv[k + 1]?.startsWith("--") || argv[k + 1] === undefined ? true : argv[++k];
}
if (!opts.surah || !opts.bg || !opts.out) {
  console.error("usage: node src/video-cli.js --surah N --from A [--to B] --bg FILE --out FILE.mp4 [--lang en] [--reciter ar.alafasy] [--top TEXT]");
  process.exit(2);
}
const log = { info: (m) => console.log(m), warn: (m) => console.warn(m), error: (m) => console.error(m) };
const quran = new Quran({ cacheDir: join(process.env.QURAN_DATA_DIR ?? "./data", "cache"), log });
await quran.load();
const still = /\.(jpe?g|png|webp)$/i.test(opts.bg);
const result = await makeVideo({
  quran,
  surah: Number(opts.surah),
  from: Number(opts.from ?? 1),
  to: Number(opts.to ?? opts.from ?? 1),
  reciter: opts.reciter ?? "ar.alafasy",
  background: opts.bg,
  still,
  lang: opts.lang ?? "en",
  top: typeof opts.top === "string" ? opts.top : null,
  work: join(tmpdir(), `quran-video-${process.pid}`),
  out: opts.out,
  log,
});
await writeFile(opts.out.replace(/\.mp4$/i, ".txt"), `${result.caption}\n`);
console.log(`done: ${result.file}, ${result.seconds.toFixed(1)} s, ayahs ${result.surah}:${result.from}-${result.to}`);
