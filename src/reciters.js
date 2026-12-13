// Reciters and live radio stations of mp3quran.net (API v3).
// Five well-known reciters are always there; the full catalogue (about 300 recordings of
// 245 reciters) and 177 radio stations are loaded at start and kept on disk.
import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { join } from "node:path";
import { cleanName, looksLikeName, setSurahNames } from "./surahs.js";

const API = "https://mp3quran.net/api/v3";

/** Short ids kept from the first version; all have the full Quran (Hafs, murattal) */
export const RECITERS = {
  alafasy: { ar: "مشاري راشد العفاسي", latin: "Mishary Rashid Alafasy", base: "https://cdn.mp3quran.net/audio/mishary-alafasy/r1/" },
  abdulbasit: { ar: "عبد الباسط عبد الصمد", latin: "Abdul Basit Abdul Samad", base: "https://cdn.mp3quran.net/audio/abdulbasit-abdulsamad/r3/" },
  maher: { ar: "ماهر المعيقلي", latin: "Maher Al-Muaiqly", base: "https://cdn.mp3quran.net/audio/maher-muaiqly/r1/" },
  sudais: { ar: "عبد الرحمن السديس", latin: "Abdul Rahman Al-Sudais", base: "https://cdn.mp3quran.net/audio/abdulrahman-sudais/r1/" },
  yasser: { ar: "ياسر الدوسري", latin: "Yasser Al-Dosari", base: "https://cdn.mp3quran.net/audio/yasser-dosari/r1/" },
};

/** "rotate": a different reciter of the five for each surah, in this order */
export const RECITER_IDS = Object.keys(RECITERS);

// The catalogue: id "m<moshaf>" → { ar, latin, rewaya, base, surahs: Set }
const catalogue = new Map();
const radios = []; // [{ id: "r<id>", ar, latin, url }]

export function surahUrl(reciterId, surah) {
  const r = RECITERS[reciterId] ?? catalogue.get(reciterId);
  return r.base + String(surah).padStart(3, "0") + ".mp3";
}

/** Whether a reciter id is known */
export function knownReciter(id) {
  return id === "rotate" || !!RECITERS[id] || catalogue.has(id);
}

/** Whether a reciter has recorded a surah */
export function hasSurah(id, surah) {
  if (RECITERS[id]) return true;
  return catalogue.get(id)?.surahs.has(surah) ?? false;
}

/** Which reciter plays a given surah: the chosen one, or the rotation */
export function reciterFor(choice, surah) {
  if (choice === "rotate") return RECITER_IDS[(surah - 1) % RECITER_IDS.length];
  return knownReciter(choice) ? choice : RECITER_IDS[0];
}

/** Name in a language (Arabic, or the Latin form for the others) */
/** A name in a language: Arabic, the language's own, else English */
const nameIn = (r, lang) => (lang === "ar" ? r.ar : r.names?.[lang] || r.latin);

export function reciterLabel(id, lang) {
  const r = RECITERS[id] ?? catalogue.get(id);
  if (!r) return id;
  const name = nameIn(r, lang);
  if (!r.rewaya || RECITERS[id]) return name;
  return `${name} · ${lang === "ar" ? r.rewayaAr : r.rewayas?.[lang] || r.rewaya}`;
}

/** For matching names: "Al-Hussary" and "husary" meet, Arabic without diacritics */
export function looseName(text) {
  return String(text ?? "")
    .toLocaleLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/^(al|el|ash|as|ad|an|ar|az)[- ]/, "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // Latin accents: Fātiha = Fatiha
    .replace(/[^a-z\u0600-\u06FF\u0400-\u04FF\u4E00-\u9FFF]/g, "") // Latin, Arabic, Cyrillic, Chinese
    .replace(/(.)\1+/g, "$1");
}
const matches = (q) => {
  const needle = looseName(q);
  return (r) => [r.ar, r.latin, ...Object.values(r.names ?? {})].some((name) => looseName(name).includes(needle));
};

/** Reciters whose name matches, for autocomplete */
export function findReciters(query, lang = "ar", limit = 25) {
  const q = String(query ?? "").trim();
  const all = [...RECITER_IDS.map((id) => [id, RECITERS[id]]), ...catalogue.entries()];
  const test = matches(q);
  // Hafs an Asim, the reading most listeners know, before the other riwayat
  const hafs = ([, r]) => (r.rewaya && !/hafs|حفص/i.test(r.rewaya + r.rewayaAr) ? 1 : 0);
  const hits = (q ? all.filter(([, r]) => test(r)) : all).sort((x, y) => hafs(x) - hafs(y));
  return hits.slice(0, limit).map(([id]) => ({ id, name: reciterLabel(id, lang).slice(0, 100) }));
}

export function radio(id) {
  return radios.find((r) => r.id === id);
}

export function findRadios(query, lang = "ar", limit = 25) {
  const q = String(query ?? "").trim();
  const hits = q ? radios.filter(matches(q)) : radios;
  return hits.slice(0, limit).map((r) => ({ id: r.id, name: nameIn(r, lang).slice(0, 100) }));
}

export function radioLabel(id, lang) {
  const r = radio(id);
  return r ? nameIn(r, lang) : id;
}

async function cached(dir, name, url, fetchImpl) {
  const file = join(dir, name);
  try {
    const res = await fetchImpl(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    await mkdir(dir, { recursive: true });
    await writeFile(`${file}.tmp`, JSON.stringify(data));
    await rename(`${file}.tmp`, file);
    return data;
  } catch (error) {
    // offline or the API is down: the last copy on disk will do
    return JSON.parse(await readFile(file, "utf8").catch(() => { throw error; }));
  }
}

/** Load the full catalogue and the radios; the five reciters work without it */
/** mp3quran.net language codes for ours */
const MP3QURAN_LANG = { ar: "ar", en: "eng", de: "de", fr: "fr", es: "es", ru: "ru", "zh-Hans": "cn" };

export async function loadCatalogue({ cacheDir, log = console, fetchImpl = fetch }) {
  const dir = join(cacheDir, "mp3quran");
  const langs = Object.keys(MP3QURAN_LANG);
  const get = (what, lang) => cached(dir, `${what}-${lang}.json`, `${API}/${what}?language=${MP3QURAN_LANG[lang]}`, fetchImpl);
  try {
    const data = {};
    await Promise.all(langs.flatMap((lang) => ["reciters", "radios", "suwar"].map(async (what) => {
      data[`${what}:${lang}`] = await get(what, lang).catch((error) => {
        if (lang === "ar") throw error; // Arabic is the base; the others only add names
        log.warn?.(`mp3quran ${what} (${lang}): ${error.message}`);
        return null;
      });
    })));
    const byId = (list) => new Map((list ?? []).map((x) => [x.id, x]));
    // soft hyphens and other invisible marks out; Latin names start with a capital
    const clean = (s) => cleanName(s);

    // surah names
    for (const lang of langs) {
      const suwar = data[`suwar:${lang}`]?.suwar;
      if (suwar) setSurahNames(lang, [...suwar].sort((x, y) => x.id - y.id).map((s) => s.name));
    }

    // reciters: one entry per recording, with the reciter's and the riwaya's name per language
    const reciterLangs = langs.map((lang) => [lang, byId(data[`reciters:${lang}`]?.reciters)]);
    catalogue.clear();
    for (const rec of data["reciters:ar"].reciters) {
      for (const m of rec.moshaf) {
        const names = {};
        const rewayas = {};
        for (const [lang, map] of reciterLangs) {
          const other = map.get(rec.id);
          if (!other) continue;
          if (looksLikeName(clean(other.name))) names[lang] = clean(other.name);
          const mo = other.moshaf.find((x) => x.id === m.id);
          if (mo && looksLikeName(clean(mo.name))) rewayas[lang] = clean(mo.name);
        }
        catalogue.set(`m${m.id}`, {
          ar: clean(rec.name),
          latin: names.en || clean(rec.name),
          rewayaAr: clean(m.name),
          rewaya: rewayas.en || clean(m.name),
          names,
          rewayas,
          base: m.server,
          surahs: new Set(String(m.surah_list).split(",").map(Number)),
        });
      }
    }
    // the five main reciters take their names from the catalogue too
    for (const main of Object.values(RECITERS)) {
      const same = [...catalogue.values()].find((c) => c.base === main.base);
      if (same) main.names = same.names;
    }

    const radioLangs = langs.map((lang) => [lang, byId(data[`radios:${lang}`]?.radios)]);
    radios.length = 0;
    for (const rad of data["radios:ar"].radios) {
      const names = {};
      for (const [lang, map] of radioLangs) {
        const name = clean(map.get(rad.id)?.name);
        if (looksLikeName(name)) names[lang] = name;
      }
      radios.push({ id: `r${rad.id}`, ar: clean(rad.name), latin: names.en || clean(rad.name), names, url: rad.url });
    }
    log.info?.(`mp3quran: ${catalogue.size} recordings, ${radios.length} radio stations, names in ${langs.length} languages`);
  } catch (error) {
    log.warn?.(`mp3quran catalogue not loaded (${error.message}); the five main reciters still work`);
  }
}
