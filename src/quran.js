// The Quran text, six translations and Tafsir al-Muyassar, from api.alquran.cloud.
// Downloaded once into the cache folder, then read from disk: every lookup is local.
import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { join } from "node:path";

const API = "https://api.alquran.cloud/v1";

/** Translation shown for each language (Arabic readers get the tafsir instead) */
export const TRANSLATIONS = {
  en: { edition: "en.sahih", name: "Saheeh International" },
  de: { edition: "de.bubenheim", name: "Bubenheim & Elyas" },
  fr: { edition: "fr.hamidullah", name: "Muhammad Hamidullah" },
  es: { edition: "es.cortes", name: "Julio Cortés" },
  ru: { edition: "ru.kuliev", name: "Эльмир Кулиев" },
  "zh-Hans": { edition: "zh.jian", name: "马坚" },
};
const TEXT = "quran-uthmani";
const PLAIN = "quran-simple-clean"; // for searching without diacritics
const TAFSIR = "ar.muyassar";
const EDITIONS = [TEXT, PLAIN, TAFSIR, ...Object.values(TRANSLATIONS).map((t) => t.edition)];


/** Arabic letters only: no diacritics, one form of alif, ya and ta marbuta, for search */
export function normalizeArabic(text) {
  return String(text)
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\uFEFF]/g, "")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

export class Quran {
  constructor({ cacheDir, log = console, fetchImpl = fetch }) {
    this.cacheDir = cacheDir;
    this.log = log;
    this.fetch = fetchImpl;
    this.editions = new Map(); // edition → surahs[] (ayahs as strings)
    this.surahs = []; // [{ number, name, englishName, englishNameTranslation, revelationType, ayahs }]
    this.ayahInfo = []; // global ayah number - 1 → { surah, ayah, page, juz, hizbQuarter, sajda }
    this.pageStart = []; // page - 1 → { surah, ayah }
  }

  async #edition(id) {
    const file = join(this.cacheDir, `${id}.json`);
    try {
      return JSON.parse(await readFile(file, "utf8"));
    } catch {
      /* not cached yet */
    }
    this.log.info?.(`downloading the Quran edition ${id}`);
    let lastError;
    for (let attempt = 1; attempt <= 4; attempt++) {
      try {
        const res = await this.fetch(`${API}/quran/${id}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const body = await res.json();
        const data = body.data;
        if (data?.surahs?.length !== 114) throw new Error("incomplete edition");
        await mkdir(this.cacheDir, { recursive: true });
        await writeFile(`${file}.tmp`, JSON.stringify(data));
        await rename(`${file}.tmp`, file);
        return data;
      } catch (error) {
        lastError = error;
        await new Promise((r) => setTimeout(r, 2000 * attempt));
      }
    }
    throw new Error(`could not download ${id}: ${lastError?.message}`);
  }

  async load() {
    for (const id of EDITIONS) {
      const data = await this.#edition(id);
      // In the Arabic editions the first ayah of each surah but At-Tawbah starts with the
      // basmala, which is ayah 1 of Al-Fatihah only: take it off
      const basmala = String(data.surahs[0].ayahs[0].text).replace(/^\uFEFF/, "").trim();
      const arabic = id === TEXT || id === PLAIN;
      const surahs = data.surahs.map((s) =>
        s.ayahs.map((a, i) => {
          let text = String(a.text).replace(/^\uFEFF/, "");
          if (arabic && i === 0 && s.number !== 1 && text.startsWith(basmala)) text = text.slice(basmala.length).trim();
          return text;
        }),
      );
      this.editions.set(id, surahs);
      if (id === TEXT) {
        this.surahs = data.surahs.map((s) => ({
          number: s.number,
          name: s.name.replace(/^سُورَةُ\s*/, ""),
          englishName: s.englishName,
          englishNameTranslation: s.englishNameTranslation,
          revelationType: s.revelationType,
          ayahs: s.ayahs.length,
        }));
        for (const s of data.surahs) {
          for (const a of s.ayahs) {
            this.ayahInfo[a.number - 1] = {
              surah: s.number,
              ayah: a.numberInSurah,
              page: a.page,
              juz: a.juz,
              hizbQuarter: a.hizbQuarter,
              sajda: !!a.sajda,
            };
            if (!this.pageStart[a.page - 1]) this.pageStart[a.page - 1] = { surah: s.number, ayah: a.numberInSurah };
          }
        }
      }
    }
    this.log.info?.(`Quran loaded: ${this.ayahInfo.length} ayahs, ${this.pageStart.length} pages`);
    return this;
  }

  get ready() {
    return this.ayahInfo.length === 6236;
  }

  surah(n) {
    return this.surahs[n - 1];
  }

  valid(s, a) {
    const surah = this.surah(s);
    return !!surah && Number.isInteger(a) && a >= 1 && a <= surah.ayahs;
  }

  /** Global ayah number, 1–6236 */
  globalNumber(s, a) {
    let n = 0;
    for (let i = 0; i < s - 1; i++) n += this.surahs[i].ayahs;
    return n + a;
  }

  fromGlobal(n) {
    const info = this.ayahInfo[n - 1];
    return info ? { surah: info.surah, ayah: info.ayah } : null;
  }

  info(s, a) {
    return this.ayahInfo[this.globalNumber(s, a) - 1];
  }

  text(s, a) {
    return this.editions.get(TEXT)[s - 1][a - 1];
  }

  plain(s, a) {
    return this.editions.get(PLAIN)[s - 1][a - 1];
  }

  tafsir(s, a) {
    return this.editions.get(TAFSIR)[s - 1][a - 1];
  }

  /** Translation for a language, or null for Arabic */
  translation(lang, s, a) {
    const t = TRANSLATIONS[lang];
    if (!t) return null;
    return { text: this.editions.get(t.edition)[s - 1][a - 1], name: t.name };
  }

  /** Previous / next ayah across surah borders */
  step(s, a, delta) {
    const n = this.globalNumber(s, a) + delta;
    if (n < 1 || n > 6236) return null;
    return this.fromGlobal(n);
  }

  random() {
    return this.fromGlobal(1 + Math.floor(Math.random() * 6236));
  }

  /** First page of a surah */
  pageOfSurah(s) {
    return this.info(s, 1).page;
  }

  /** Surahs that start or continue on a page */
  surahsOnPage(p) {
    const start = this.pageStart[p - 1];
    const next = this.pageStart[p];
    const last = next ? this.step(next.surah, next.ayah, -1) : { surah: 114, ayah: 6 };
    const out = [];
    for (let s = start.surah; s <= last.surah; s++) out.push(s);
    return out;
  }

  /**
   * Search the Arabic text (diacritics ignored) or, for other languages, the translation.
   * Returns up to `limit` { surah, ayah } and the total count.
   */
  search(query, lang = "ar", limit = 50) {
    const q = String(query).trim();
    if (q.length < 2) return { total: 0, results: [] };
    const arabic = /[؀-ۿ]/.test(q);
    const edition = arabic ? PLAIN : TRANSLATIONS[lang]?.edition ?? TRANSLATIONS.en.edition;
    const needle = arabic ? normalizeArabic(q) : q.toLocaleLowerCase();
    const surahs = this.editions.get(edition);
    const results = [];
    let total = 0;
    for (let s = 0; s < 114; s++) {
      for (let a = 0; a < surahs[s].length; a++) {
        const hay = arabic ? normalizeArabic(surahs[s][a]) : surahs[s][a].toLocaleLowerCase();
        if (hay.includes(needle)) {
          total++;
          if (results.length < limit) results.push({ surah: s + 1, ayah: a + 1 });
        }
      }
    }
    return { total, results };
  }

  /** Ayahs that are prayers beginning with «رَبَّنَا» or «رَبِّ», for the duas */
  quranicDuas() {
    if (this._duas) return this._duas;
    const out = [];
    for (let s = 1; s <= 114; s++) {
      for (let a = 1; a <= this.surah(s).ayahs; a++) {
        const plain = normalizeArabic(this.plain(s, a));
        if (/(^| )ربنا /.test(plain) && plain.indexOf("ربنا") < 40) out.push({ surah: s, ayah: a });
      }
    }
    this._duas = out;
    return out;
  }

  /** Mp3 of one ayah by Alafasy (islamic.network CDN) */
  ayahAudio(s, a) {
    return `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${this.globalNumber(s, a)}.mp3`;
  }

  /** Image of one ayah in Uthmani script (islamic.network CDN) */
  ayahImage(s, a) {
    return onPaper(`https://cdn.islamic.network/quran/images/high-resolution/${s}_${a}.png`);
  }
}

/**
 * The page and ayah images are black text on a transparent background, which vanishes on
 * Zrzur's dark theme: wsrv.nl (an open-source image CDN) puts them on paper-white.
 * QURAN_IMAGE_PROXY=none sends the images as they are.
 */
const IMAGE_PROXY = process.env.QURAN_IMAGE_PROXY ?? 'https://wsrv.nl/?bg=fdfaf2&output=png&url=';
export const onPaper = (url) => (IMAGE_PROXY === 'none' ? url : IMAGE_PROXY + encodeURIComponent(url));

/**
 * Page image of the Madinah mushaf (604 pages, King Fahd Complex), from files.quran.app (the
 * pages of the Quran for Android app). quran.ksu.edu.sa has them too but answers too slowly for
 * Zrzur's media proxy. QURAN_MUSHAF_PAGES may name another copy: {page} is the number, {page3}
 * the number with three digits.
 */
const PAGES = process.env.QURAN_MUSHAF_PAGES || 'https://files.quran.app/hafs/madani/width_1024/page{page3}.png';
export function pageImage(page) {
  return onPaper(PAGES.replace('{page3}', String(page).padStart(3, '0')).replace('{page}', String(page)));
}
