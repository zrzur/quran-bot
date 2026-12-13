// Reciters and live radio stations of mp3quran.net (API v3).
// Five well-known reciters are always there; the full catalogue (about 300 recordings of
// 245 reciters) and 177 radio stations are loaded at start and kept on disk.
import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { join } from "node:path";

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
export function reciterLabel(id, lang) {
  const r = RECITERS[id] ?? catalogue.get(id);
  if (!r) return id;
  const name = lang === "ar" ? r.ar : r.latin;
  return r.rewaya && !RECITERS[id] ? `${name} · ${lang === "ar" ? r.rewayaAr : r.rewaya}` : name;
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
    .replace(/[^a-z\u0600-\u06FF]/g, "")
    .replace(/(.)\1+/g, "$1");
}
const matches = (q) => {
  const needle = looseName(q);
  return (r) => looseName(r.ar).includes(needle) || looseName(r.latin).includes(needle);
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
  return hits.slice(0, limit).map((r) => ({ id: r.id, name: (lang === "ar" ? r.ar : r.latin).slice(0, 100) }));
}

export function radioLabel(id, lang) {
  const r = radio(id);
  return r ? (lang === "ar" ? r.ar : r.latin) : id;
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
export async function loadCatalogue({ cacheDir, log = console, fetchImpl = fetch }) {
  const dir = join(cacheDir, "mp3quran");
  try {
    const [ar, en, radAr, radEn] = await Promise.all([
      cached(dir, "reciters-ar.json", `${API}/reciters?language=ar`, fetchImpl),
      cached(dir, "reciters-en.json", `${API}/reciters?language=eng`, fetchImpl),
      cached(dir, "radios-ar.json", `${API}/radios?language=ar`, fetchImpl),
      cached(dir, "radios-en.json", `${API}/radios?language=eng`, fetchImpl),
    ]);
    const english = new Map(en.reciters.map((r) => [r.id, r]));
    catalogue.clear();
    for (const r of ar.reciters) {
      const e = english.get(r.id);
      for (const m of r.moshaf) {
        const me = e?.moshaf.find((x) => x.id === m.id);
        catalogue.set(`m${m.id}`, {
          ar: String(r.name).trim(),
          latin: String(e?.name ?? r.name).trim(),
          rewayaAr: String(m.name).trim(),
          rewaya: String(me?.name ?? m.name).trim(),
          base: m.server,
          surahs: new Set(String(m.surah_list).split(",").map(Number)),
        });
      }
    }
    const radioEn = new Map(radEn.radios.map((r) => [r.id, r]));
    radios.length = 0;
    for (const r of radAr.radios) {
      radios.push({ id: `r${r.id}`, ar: String(r.name).trim(), latin: String(radioEn.get(r.id)?.name ?? r.name).trim(), url: r.url });
    }
    log.info?.(`mp3quran: ${catalogue.size} recordings, ${radios.length} radio stations`);
  } catch (error) {
    log.warn?.(`mp3quran catalogue not loaded (${error.message}); the five main reciters still work`);
  }
}
