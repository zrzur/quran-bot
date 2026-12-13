// Azkar and duas of Hisn al-Muslim (hisnmuslim.com API), Arabic with an English translation.
// The list of 132 chapters is read once; each chapter is read when first asked for, then
// kept on disk.
import { AZKAR_TITLES, azkarTitle } from "./azkar-titles.js";
import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { join } from "node:path";

const API = "https://www.hisnmuslim.com/api";

/** Chapters used by the automatic posts (ids of hisnmuslim.com) */
export const MORNING_EVENING = 27;
export const SLEEP = 28;
// morning and evening, after the prayer, istighfar, the virtue of tasbih, how the Prophet
// glorified Allah, blessings upon the Prophet
export const AUTO_AZKAR = [27, 25, 129, 130, 131, 107];
// worry and grief, anguish, difficulty, after a sin, displeasing events, calamity,
// before the salam, qunut, fear of shirk, pleasing or displeasing news
export const AUTO_DUAS = [34, 35, 43, 44, 46, 53, 24, 32, 92, 106];

const first = (obj) => (obj && typeof obj === "object" ? obj[Object.keys(obj)[0]] : undefined);
const https = (url) => String(url ?? "").replace(/^http:/, "https:");

export class Azkar {
  constructor({ cacheDir, log = console, fetchImpl = fetch }) {
    this.dir = join(cacheDir, "azkar");
    this.log = log;
    this.fetch = fetchImpl;
    this.chapters = []; // [{ id, ar, en }]
    this.cache = new Map(); // id → [{ id, ar, en, note, repeat, audio }]
  }

  async #json(name, url) {
    const file = join(this.dir, name);
    try {
      return JSON.parse(await readFile(file, "utf8"));
    } catch {
      /* not cached */
    }
    const res = await this.fetch(url);
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    // hisnmuslim.com sends a byte order mark
    const data = JSON.parse((await res.text()).replace(/^\uFEFF/, ""));
    await mkdir(this.dir, { recursive: true });
    await writeFile(`${file}.tmp`, JSON.stringify(data));
    await rename(`${file}.tmp`, file);
    return data;
  }

  async load() {
    const ar = first(await this.#json("index-ar.json", `${API}/ar/husn_ar.json`)) ?? [];
    const en = first(await this.#json("index-en.json", `${API}/en/husn_en.json`)) ?? [];
    const english = new Map(en.map((c) => [c.ID, c.TITLE]));
    this.chapters = ar.map((c) => ({ id: c.ID, ar: String(c.TITLE).trim(), en: String(english.get(c.ID) ?? c.TITLE).trim() }));
    this.log.info?.(`azkar: ${this.chapters.length} chapters`);
    return this;
  }

  chapter(id) {
    return this.chapters.find((c) => c.id === Number(id));
  }

  /** Chapters whose title matches, for autocomplete */
  find(query, lang = "ar", limit = 25) {
    const q = String(query ?? "").trim().toLocaleLowerCase();
    const list = q
      ? this.chapters.filter((c) => String(c.id) === q || [c.ar, c.en, ...(AZKAR_TITLES[c.id] ?? [])].some((x) => x.toLocaleLowerCase().includes(q)))
      : this.chapters;
    return list.slice(0, limit).map((c) => ({ id: c.id, title: azkarTitle(c, lang) }));
  }

  /** The azkar of a chapter */
  async items(id) {
    id = Number(id);
    if (this.cache.has(id)) return this.cache.get(id);
    const ar = first(await this.#json(`${id}-ar.json`, `${API}/ar/${id}.json`)) ?? [];
    let en = [];
    try {
      en = first(await this.#json(`${id}-en.json`, `${API}/en/${id}.json`)) ?? [];
    } catch (error) {
      this.log.warn?.(`azkar ${id} in English: ${error.message}`);
    }
    const english = new Map(en.map((z) => [z.ID, z]));
    const items = ar.map((z) => {
      const e = english.get(z.ID);
      return {
        id: z.ID,
        ar: String(z.ARABIC_TEXT ?? "").trim(),
        en: String(e?.TRANSLATED_TEXT ?? "").trim(),
        note: String(e?.LANGUAGE_ARABIC_TRANSLATED_TEXT ?? "").trim(),
        repeat: Number(z.REPEAT) || 1,
        audio: https(z.AUDIO),
      };
    });
    this.cache.set(id, items);
    return items;
  }

  /** A random dhikr from the given chapters */
  async random(chapters = AUTO_AZKAR) {
    const id = chapters[Math.floor(Math.random() * chapters.length)];
    const items = await this.items(id);
    if (!items.length) return null;
    return { chapter: this.chapter(id), item: items[Math.floor(Math.random() * items.length)] };
  }
}
