// Nature footage for the Quran videos (proposal 0039): free stock clips from Coverr, Pexels and
// Pixabay, searched by theme, without people where the search can tell, never AI-made. Each needs
// a free API key (COVERR_API_KEY, PEXELS_API_KEY, PIXABAY_API_KEY). Without them, or when nothing
// fits, the videos use the bot's photos. Coverr asks that its videos be credited: the caption
// names it (see credit).
// Not YouTube, TikTok or Instagram: their terms forbid taking videos, which belong to their makers.
import { createWriteStream } from "node:fs";
import { mkdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { PHOTOS } from "./cards.js";
import { sceneOf } from "./scene.js";

/** The lightest a night clip may be, on average (0 black, 1 white) */
export const NIGHT_LIGHT = 0.36;

/** Calm nature only: mountains, forests, sea, sky; never people, cities or animals */
export const THEMES = [
  "misty mountains", "mountain lake", "foggy forest", "pine forest aerial", "calm sea sunset",
  "ocean waves slow", "clouds over mountains", "waterfall forest", "desert dunes", "starry night sky",
  "green valley", "snowy mountains", "river in forest", "sunrise over mountains",
];
/**
 * Night scenes for the "night" style (Maher, 2026-12-13, after two Instagram clips): rain or snow
 * falling in a lamp's light, wet leaves at night. A lamp, a wall or a parked car may be in them;
 * people and animals never.
 */
export const NIGHT_THEMES = [
  "rain at night", "snow falling at night", "rain street lamp", "snowfall street light", "rain on leaves night",
  "heavy rain night", "rain drops night", "snow night",
];
/**
 * Sky and nature scenes for the night style too (Maher, 2026-12-14: the rain and snow alone ran
 * out in a day and came back again): stars, the moon, storms, the sea, mist, sunsets, waterfalls.
 * About a thousand sharp clips without people instead of sixty; a light one is dimmed under the
 * words (see lightOf).
 */
export const SCENE_THEMES = [
  "milky way timelapse", "starry sky timelapse", "moon clouds night", "full moon night", "night clouds timelapse",
  "lightning storm night", "ocean waves night", "moonlight sea", "foggy forest", "misty mountains dawn",
  "sunset clouds timelapse", "sunrise mountains", "desert night stars", "dark clouds storm", "waterfall forest",
  "calm lake dawn", "golden hour clouds",
];
// a scene is nature: nothing built, no vehicle, nothing drawn or computer-made
const MADE = /\b(city|cityscape|skyscrapers?|tower|buildings?|architecture|street|road|cars?|traffic|boats?|ships?|yacht|plane|airplane|aircraft|3d|render|cgi|abstract|loop|particles?|planets?|earth|spaceship|space station|digital|animation|illustration|background graphic)\b/i;
const NATURE = /\b(stars?|starry|milky ?way|galaxy|moon|moonlight|night sky|clouds?|cloudy|lightning|thunder|storm|ocean|sea|waves?|lake|fog|foggy|mist|misty|mountains?|forest|trees?|desert|dunes?|sunset|sunrise|dawn|dusk|twilight|golden hour|waterfall|river|rain|snow)\b/i;
/**
 * Makkah and Madinah (Maher, 2026-12-14): the Haram, the Kaaba, the clock tower, the Prophet's
 * Mosque. Only a few such clips are free to use (Pixabay), so one video in five, and a clip may
 * come back after thirty others. Pilgrims are in them; a close face or a person alone is not.
 */
export const HOLY_THEMES = ["masjid al haram", "mecca clock tower", "kaaba", "prophet mosque", "medina mosque"];
const HOLY = /\b(mecca|makkah|kaaba|al-haram|masjid al haram|medina|madinah|prophet.s mosque|masjid an-nabawi|nabawi)\b/i;
const CLOSE = /\b(woman|women|girls?|man|men|boys?|face|selfie|portrait|close-up|closeup|hijab|headscarf|reading|morocco|essaouira|marrakech|chefchaouen|tunisia)\b/i;
const sceneKind = (theme) => (NIGHT_THEMES.includes(theme) ? "night" : SCENE_THEMES.includes(theme) ? "scene" : HOLY_THEMES.includes(theme) ? "holy" : "day");
// people and animals: never, in any style; at night also nothing busy or made-up
const LIVING = /\b(person|people|man|men|woman|women|girls?|boys?|child|children|kids?|couples?|hikers?|tourists?|walking|selfie|crowd|face|hands?|human|smoking|model|fashion|portrait|lifestyle|umbrella|driving|drives?|traffic|highway|retro|neon|fireworks?|festival|celebration|christmas|animation|illustration|cartoon|covid|virus|telephone|smartphone|screen|sport|basketball|eating|dogs?|cats?|horses?|cows?|birds?|animals?|insects?|deer)\b/i;
// a night clip shows rain or snow falling, and it is night, or a lamp's light
const WEATHER = /\b(rain|raining|rainy|raindrops?|rainfall|downpour|drizzle|snow|snowing|snowfall|snowflakes?|falling[- ]snow|snowstorm)\b/i;
const DARK = /\b(night|dark|darkness|evening|dusk|twilight|street ?lights?|street ?lamps?|streetlamp|lamp|lantern|moody|backlit|glow|moonlight)\b/i;
/**
 * Whether a clip's words fit: "night" asks for falling rain or snow in the dark, "scene" for sky
 * or nature with nothing built; true stands for "night"
 */
export function fitsStyle(text, kind = false) {
  if (kind === true || kind === "night") return !LIVING.test(text) && WEATHER.test(text) && DARK.test(text);
  if (kind === "scene") return !LIVING.test(text) && !MADE.test(text) && NATURE.test(text);
  if (kind === "holy") return HOLY.test(text) && !CLOSE.test(text);
  return !PEOPLE.test(text);
}

/** Of the fitting clips, a random one among the best liked (Pixabay sends them most popular first) */
const LIKED = 60;
// people, anything man-made (a pool, a fountain, a city, a road) and animals
const PEOPLE = new RegExp(`\\b(${[
  "person", "people", "man", "men", "woman", "women", "girl", "boy", "child", "kids?", "couple", "hikers?", "tourists?", "walking", "selfie", "crowd", "face",
  "pool", "fountain", "building", "architecture", "city", "urban", "street", "road", "cars?", "house", "hotel", "interior", "bridge", "boat",
  "ski", "skiing", "fences?", "net", "ropes?", "poles?", "cables?", "wires?", "lift", "tents?", "cabin", "signs?", "window", "train", "plane", "green screen",
  "dog", "cat", "horse", "cow", "bird", "animal",
].join("|")})\\b`, "i");

/** Pick the best file of a Pexels video: portrait HD (1080 wide or less), the smallest that is sharp */
export function bestFile(video) {
  const files = (video.video_files ?? []).filter((f) => f.file_type === "video/mp4" && f.width && f.height);
  const portrait = files.filter((f) => f.height > f.width && f.width >= 720 && f.width <= 1440);
  const pool = portrait.length ? portrait : files.filter((f) => f.width >= 1280 && f.width <= 2560);
  return pool.sort((a, b) => Math.abs(a.width - 1080) - Math.abs(b.width - 1080))[0] ?? null;
}

/** How many pixels wide a file stays once cropped to 9:16 (a landscape clip loses its sides) */
export const cropWidth = (f) => Math.min(f.width, Math.round((f.height * 9) / 16));

/**
 * A Pixabay hit's best file: the smallest that still fills the 1080-wide frame once cropped to
 * portrait (a 3840x2160 landscape file keeps 1215 px, a 1920x1080 one only 608), else the
 * sharpest there is.
 */
export function pixabayFile(hit) {
  const files = Object.values(hit.videos ?? {}).filter((f) => f?.url && Math.max(f.width, f.height) >= 1280);
  const sharp = files.filter((f) => cropWidth(f) >= 1080).sort((a, b) => a.width * a.height - b.width * b.height);
  return sharp[0] ?? files.sort((a, b) => cropWidth(b) - cropWidth(a))[0] ?? null;
}

/** A suitable clip from Pixabay hits, or null */
export function pickPixabay(hits, { minSeconds = 10, avoid = new Set(), night = false } = {}) {
  const fits = hits.filter((h) => h.duration >= minSeconds && !avoid.has(`pixabay-${h.id}`) && fitsStyle(h.tags ?? "", night) && pixabayFile(h));
  // sharp ones first: those that fill the frame without being blown up
  const sharp = fits.filter((h) => cropWidth(pixabayFile(h)) >= 1080);
  const pool = (sharp.length ? sharp : fits).sort((a, b) => (b.likes ?? 0) - (a.likes ?? 0)).slice(0, LIKED);
  return pool[Math.floor(Math.random() * pool.length)] ?? null;
}

/** A suitable clip from Coverr hits, or null */
export function pickCoverr(hits, { minSeconds = 10, avoid = new Set(), night = false } = {}) {
  const fits = hits.filter((h) =>
    h.duration >= minSeconds && !avoid.has(`coverr-${h.id}`) && h.urls?.mp4 && !h.is_ai_generated && !h.is_premium &&
    fitsStyle(`${h.title ?? ""} ${h.description ?? ""} ${(h.tags ?? []).join(" ")}`, night));
  // the sharpest first: a portrait clip, or a large landscape one cropped to portrait
  const best = fits.filter((h) => h.is_vertical || (h.max_height ?? 0) >= 1080);
  const pool = best.length ? best : fits;
  return pool[Math.floor(Math.random() * pool.length)] ?? null;
}

/** A suitable clip from a Pexels search result, or null */
export function pickVideo(videos, { minSeconds = 10, avoid = new Set(), night = false } = {}) {
  const fits = videos.filter((v) =>
    v.duration >= minSeconds && !avoid.has(v.id) && fitsStyle(`${(v.url ?? "").replace(/[-/]/g, " ")} ${v.user?.name ?? ""}`, night) && bestFile(v));
  return fits[Math.floor(Math.random() * fits.length)] ?? null;
}

export class Footage {
  constructor({
    apiKey = process.env.PEXELS_API_KEY, pixabayKey = process.env.PIXABAY_API_KEY, coverrKey = process.env.COVERR_API_KEY,
    dir, assets, fetchImpl = fetch, log = console, ffmpeg = "ffmpeg", ffprobe = "ffprobe",
  }) {
    Object.assign(this, { apiKey, pixabayKey, coverrKey, dir, assets, fetch: fetchImpl, log, ffmpeg, ffprobe });
    this.used = new Set(); // clips already used in this run
  }

  /**
   * A background for a video: { file, still, credit }.
   * @param minSeconds  the clip loops if it is shorter than the video; shorter than this looks cut
   */
  async pick({ theme = THEMES[Math.floor(Math.random() * THEMES.length)], minSeconds = 10 } = {}) {
    const kind = sceneKind(theme);
    const night = kind === "night";
    // the sources in a random order, so the videos do not all look alike
    const sources = [
      this.coverrKey && (() => this.#coverr(theme, minSeconds, kind)),
      this.apiKey && (() => this.#pexels(theme, minSeconds, kind)),
      this.pixabayKey && (() => this.#pixabay(theme, minSeconds, kind)),
    ].filter(Boolean).sort(() => Math.random() - 0.5);
    // a night clip must look like night: white words need a dark picture (its words can say
    // "rain, dark" over a grey day sky); a bright one is set aside and the next one tried
    for (let round = 0; round < (kind === "day" ? 1 : 6); round++) {
      for (const source of sources) {
        try {
          const clip = await source();
          if (!clip) continue;
          if (night && !(await this.dark(clip.file))) {
            this.log.info?.(`footage: ${clip.key} too bright for the night style`);
            continue;
          }
          // a scene may be light (a sunset, white clouds): how light, so the words get a dimmer
          if (kind === "scene" || kind === "holy") clip.light = await this.lightOf(clip.file).catch(() => null);
          return clip;
        } catch (error) {
          this.log.warn?.(`footage: ${error.message}`);
        }
      }
    }
    const name = PHOTOS[Math.floor(Math.random() * PHOTOS.length)];
    return { file: join(this.assets, "photos", `${name}.jpg`), still: true, credit: null, theme: name };
  }

  /** A clip's mean lightness, 0 black to 1 white, or null */
  async lightOf(file) {
    const scene = await sceneOf(file, { ffmpeg: this.ffmpeg, ffprobe: this.ffprobe });
    return scene ? (scene.top.light + scene.bottom.light) / 2 : null;
  }

  /** Whether a clip is dark enough for white words (its frames' mean lightness) */
  async dark(file) {
    const scene = await sceneOf(file, { ffmpeg: this.ffmpeg, ffprobe: this.ffprobe });
    return !scene || (scene.top.light + scene.bottom.light) / 2 <= NIGHT_LIGHT;
  }

  async #download(url, file) {
    await mkdir(this.dir, { recursive: true });
    if (await stat(file).then((s) => s.size > 0, () => false)) return;
    const body = await this.fetch(url);
    if (!body.ok) throw new Error(`footage file: HTTP ${body.status}`);
    await pipeline(Readable.fromWeb(body.body), createWriteStream(file));
  }

  async #coverr(theme, minSeconds, night) {
    if (night === "scene" || night === "holy") return null; // its tags are too thin to tell a built thing from nature
    const search = async (vertical) => {
      const filter = vertical ? "is_vertical:true,-is_ai_generated:true" : "-is_ai_generated:true";
      const url = `https://api.coverr.co/videos?query=${encodeURIComponent(theme)}&urls=true&page_size=50&filter=${encodeURIComponent(filter)}`;
      const res = await this.fetch(url, { headers: { "x-api-key": this.coverrKey } });
      if (!res.ok) throw new Error(`Coverr search: HTTP ${res.status}`);
      return (await res.json()).hits ?? [];
    };
    // portrait clips first; landscape ones are cropped
    const hit = pickCoverr(await search(true), { minSeconds, avoid: this.used, night }) ?? pickCoverr(await search(false), { minSeconds, avoid: this.used, night });
    if (!hit) return null;
    this.used.add(`coverr-${hit.id}`);
    const file = join(this.dir, `coverr-${hit.id}.mp4`);
    await this.#download(hit.urls.mp4, file);
    // counted as a download, as Coverr asks when the file is fetched by the app
    await this.fetch(`https://api.coverr.co/videos/${hit.id}/stats/downloads`, { method: "PATCH", headers: { "x-api-key": this.coverrKey } }).catch(() => {});
    return { file, still: false, credit: "Video: Coverr (coverr.co)", theme, id: hit.id, key: `coverr-${hit.id}`, title: hit.title };
  }

  async #pixabay(theme, minSeconds, night) {
    const url = `https://pixabay.com/api/videos/?key=${encodeURIComponent(this.pixabayKey)}&q=${encodeURIComponent(theme)}&video_type=film&safesearch=true&per_page=200`;
    const res = await this.fetch(url);
    if (!res.ok) throw new Error(`Pixabay search: HTTP ${res.status}`);
    // the few Makkah clips may come back: only those turned down and the last thirty are avoided
    const avoid = night === "holy" ? new Set([...(this.rejected ?? []), ...(this.recent ?? [])]) : this.used;
    const hit = pickPixabay((await res.json()).hits ?? [], { minSeconds, avoid, night });
    if (!hit) return null;
    this.used.add(`pixabay-${hit.id}`);
    const best = pixabayFile(hit);
    const file = join(this.dir, `pixabay-${hit.id}-${best.width}.mp4`);
    await this.#download(best.url, file);
    return { file, still: false, credit: `Video: ${hit.user ?? "Pixabay"} (Pixabay)`, theme, id: hit.id, key: `pixabay-${hit.id}` };
  }

  async #pexels(theme, minSeconds, night) {
    if (night === "scene" || night === "holy") return null;
    const url = `https://api.pexels.com/videos/search?query=${encodeURIComponent(theme)}&orientation=portrait&size=medium&per_page=40`;
    const res = await this.fetch(url, { headers: { Authorization: this.apiKey } });
    if (!res.ok) throw new Error(`Pexels search: HTTP ${res.status}`);
    const video = pickVideo((await res.json()).videos ?? [], { minSeconds, avoid: this.used, night });
    if (!video) return null;
    this.used.add(video.id);
    const best = bestFile(video);
    const file = join(this.dir, `pexels-${video.id}-${best.width}.mp4`);
    await this.#download(best.link, file);
    return { file, still: false, credit: `Video: ${video.user?.name ?? "Pexels"} (Pexels)`, theme, id: video.id, key: video.id };
  }
}
