// Nature footage for the Quran videos (proposal 0039): free stock clips from Pexels and Pixabay
// (both licences: free to use and edit, on social media too, no attribution required), searched
// by theme, without people where the search can tell. Each needs a free API key (PEXELS_API_KEY,
// PIXABAY_API_KEY). Without them, or when nothing fits, the videos use the bot's photos.
// Not YouTube, TikTok or Instagram: their terms forbid taking videos, which belong to their makers.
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

/** A Pixabay hit's best file: the size nearest 1920 wide (landscape, cropped to portrait later) */
export function pixabayFile(hit) {
  const files = Object.values(hit.videos ?? {}).filter((f) => f?.url && f.width >= 1280);
  return files.sort((a, b) => Math.abs(a.width - 1920) - Math.abs(b.width - 1920))[0] ?? null;
}

/** A suitable clip from Pixabay hits, or null */
export function pickPixabay(hits, { minSeconds = 10, avoid = new Set() } = {}) {
  const fits = hits.filter((h) => h.duration >= minSeconds && !avoid.has(`pixabay-${h.id}`) && !PEOPLE.test(h.tags ?? "") && pixabayFile(h));
  return fits[Math.floor(Math.random() * fits.length)] ?? null;
}

/** A suitable clip from a Pexels search result, or null */
export function pickVideo(videos, { minSeconds = 10, avoid = new Set() } = {}) {
  const fits = videos.filter((v) =>
    v.duration >= minSeconds && !avoid.has(v.id) && !PEOPLE.test(`${v.url ?? ""} ${v.user?.name ?? ""}`) && bestFile(v));
  return fits[Math.floor(Math.random() * fits.length)] ?? null;
}

export class Footage {
  constructor({ apiKey = process.env.PEXELS_API_KEY, pixabayKey = process.env.PIXABAY_API_KEY, dir, assets, fetchImpl = fetch, log = console }) {
    Object.assign(this, { apiKey, pixabayKey, dir, assets, fetch: fetchImpl, log });
    this.used = new Set(); // clips already used in this run
  }

  /**
   * A background for a video: { file, still, credit }.
   * @param minSeconds  the clip loops if it is shorter than the video; shorter than this looks cut
   */
  async pick({ theme = THEMES[Math.floor(Math.random() * THEMES.length)], minSeconds = 10 } = {}) {
    // the two sources in turn, so the videos do not all look alike
    const sources = [this.apiKey && (() => this.#pexels(theme, minSeconds)), this.pixabayKey && (() => this.#pixabay(theme, minSeconds))].filter(Boolean);
    if (Math.random() < 0.5) sources.reverse();
    for (const source of sources) {
      try {
        const clip = await source();
        if (clip) return clip;
      } catch (error) {
        this.log.warn?.(`footage: ${error.message}`);
      }
    }
    const name = PHOTOS[Math.floor(Math.random() * PHOTOS.length)];
    return { file: join(this.assets, "photos", `${name}.jpg`), still: true, credit: null, theme: name };
  }

  async #download(url, file) {
    await mkdir(this.dir, { recursive: true });
    if (await stat(file).then((s) => s.size > 0, () => false)) return;
    const body = await this.fetch(url);
    if (!body.ok) throw new Error(`footage file: HTTP ${body.status}`);
    await pipeline(Readable.fromWeb(body.body), createWriteStream(file));
  }

  async #pixabay(theme, minSeconds) {
    const url = `https://pixabay.com/api/videos/?key=${encodeURIComponent(this.pixabayKey)}&q=${encodeURIComponent(theme)}&video_type=film&safesearch=true&per_page=50`;
    const res = await this.fetch(url);
    if (!res.ok) throw new Error(`Pixabay search: HTTP ${res.status}`);
    const hit = pickPixabay((await res.json()).hits ?? [], { minSeconds, avoid: this.used });
    if (!hit) return null;
    this.used.add(`pixabay-${hit.id}`);
    const best = pixabayFile(hit);
    const file = join(this.dir, `pixabay-${hit.id}-${best.width}.mp4`);
    await this.#download(best.url, file);
    return { file, still: false, credit: `Video: ${hit.user ?? "Pixabay"} (Pixabay)`, theme, id: hit.id };
  }

  async #pexels(theme, minSeconds) {
    const url = `https://api.pexels.com/videos/search?query=${encodeURIComponent(theme)}&orientation=portrait&size=medium&per_page=40`;
    const res = await this.fetch(url, { headers: { Authorization: this.apiKey } });
    if (!res.ok) throw new Error(`Pexels search: HTTP ${res.status}`);
    const video = pickVideo((await res.json()).videos ?? [], { minSeconds, avoid: this.used });
    if (!video) return null;
    this.used.add(video.id);
    const best = bestFile(video);
    const file = join(this.dir, `pexels-${video.id}-${best.width}.mp4`);
    await this.#download(best.link, file);
    return { file, still: false, credit: `Video: ${video.user?.name ?? "Pexels"} (Pexels)`, theme, id: video.id };
  }
}
