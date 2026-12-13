// Nature footage for the Quran videos (proposal 0039): free stock clips from Pexels (Pexels
// licence: free to use and edit, on social media too, no attribution required), searched by
// theme, portrait, without people where the search can tell. Needs a free API key
// (PEXELS_API_KEY). Without one, or when nothing fits, the videos use the bot's photos.
import { createWriteStream } from "node:fs";
import { mkdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { PHOTOS } from "./cards.js";

/** Calm nature only: mountains, forests, sea, sky; never people, cities or animals */
export const THEMES = [
  "misty mountains", "mountain lake", "foggy forest", "pine forest aerial", "calm sea sunset",
  "ocean waves slow", "clouds over mountains", "waterfall forest", "desert dunes", "starry night sky",
  "green valley", "snowy mountains", "river in forest", "sunrise over mountains",
];
const PEOPLE = /\b(person|people|man|woman|girl|boy|child|couple|hiker|tourist|walking|selfie|crowd|face)\b/i;

/** Pick the best file of a Pexels video: portrait HD (1080 wide or less), the smallest that is sharp */
export function bestFile(video) {
  const files = (video.video_files ?? []).filter((f) => f.file_type === "video/mp4" && f.width && f.height);
  const portrait = files.filter((f) => f.height > f.width && f.width >= 720 && f.width <= 1440);
  const pool = portrait.length ? portrait : files.filter((f) => f.width >= 1280 && f.width <= 2560);
  return pool.sort((a, b) => Math.abs(a.width - 1080) - Math.abs(b.width - 1080))[0] ?? null;
}

/** A suitable clip from a Pexels search result, or null */
export function pickVideo(videos, { minSeconds = 10, avoid = new Set() } = {}) {
  const fits = videos.filter((v) =>
    v.duration >= minSeconds && !avoid.has(v.id) && !PEOPLE.test(`${v.url ?? ""} ${v.user?.name ?? ""}`) && bestFile(v));
  return fits[Math.floor(Math.random() * fits.length)] ?? null;
}

export class Footage {
  constructor({ apiKey = process.env.PEXELS_API_KEY, dir, assets, fetchImpl = fetch, log = console }) {
    Object.assign(this, { apiKey, dir, assets, fetch: fetchImpl, log });
    this.used = new Set(); // clips already used in this run
  }

  /**
   * A background for a video: { file, still, credit }.
   * @param minSeconds  the clip loops if it is shorter than the video; shorter than this looks cut
   */
  async pick({ theme = THEMES[Math.floor(Math.random() * THEMES.length)], minSeconds = 10 } = {}) {
    if (this.apiKey) {
      try {
        const clip = await this.#pexels(theme, minSeconds);
        if (clip) return clip;
      } catch (error) {
        this.log.warn?.(`footage: ${error.message}`);
      }
    }
    const name = PHOTOS[Math.floor(Math.random() * PHOTOS.length)];
    return { file: join(this.assets, "photos", `${name}.jpg`), still: true, credit: null, theme: name };
  }

  async #pexels(theme, minSeconds) {
    const url = `https://api.pexels.com/videos/search?query=${encodeURIComponent(theme)}&orientation=portrait&size=medium&per_page=40`;
    const res = await this.fetch(url, { headers: { Authorization: this.apiKey } });
    if (!res.ok) throw new Error(`Pexels search: HTTP ${res.status}`);
    const video = pickVideo((await res.json()).videos ?? [], { minSeconds, avoid: this.used });
    if (!video) return null;
    this.used.add(video.id);
    const best = bestFile(video);
    await mkdir(this.dir, { recursive: true });
    const file = join(this.dir, `pexels-${video.id}-${best.width}.mp4`);
    const cached = await stat(file).then((s) => s.size > 0, () => false);
    if (!cached) {
      const body = await this.fetch(best.link);
      if (!body.ok) throw new Error(`Pexels file: HTTP ${body.status}`);
      await pipeline(Readable.fromWeb(body.body), createWriteStream(file));
    }
    return { file, still: false, credit: `Video: ${video.user?.name ?? "Pexels"} (Pexels)`, theme, id: video.id };
  }
}
