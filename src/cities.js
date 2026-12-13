// Cities for the prayer-time options, suggested from the first letters typed (Maher,
// 2026-12-13). The list is GeoNames' cities of 100,000 people and more (CC BY 4.0,
// geonames.org), with their names in Arabic, Russian and Chinese where GeoNames has them;
// country names come from the runtime (Intl), in the asker's language.
import { readFileSync } from "node:fs";

const CITIES = JSON.parse(readFileSync(new URL("../assets/cities.json", import.meta.url), "utf8"));

/** Lower case, no accents or Arabic marks, one form of alef, ya and ta marbuta */
export function fold(text) {
  return String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[\u0623\u0625\u0622\u0671]/g, "\u0627")
    .replace(/\u0649/g, "\u064A")
    .replace(/\u0629/g, "\u0647")
    .toLocaleLowerCase()
    .trim();
}

for (const c of CITIES) c.keys = [c.n, c.ar, c.ru, c.zh, ...(c.l ?? []), ...(c.k ?? [])].filter(Boolean).map(fold);

const regions = new Map();
/** A country's name in a language (zh-Hans included) */
export function countryName(code, lang = "en") {
  const key = lang === "zh-Hans" ? "zh-Hans" : lang;
  if (!regions.has(key)) regions.set(key, new Intl.DisplayNames([key, "en"], { type: "region" }));
  try {
    return regions.get(key).of(code) ?? code;
  } catch {
    return code;
  }
}

/** A city's name in a language, English when GeoNames has none */
const localName = (c, lang) => (lang === "ar" ? c.ar : lang === "ru" ? c.ru : lang === "zh-Hans" ? c.zh : null) ?? c.n;

/**
 * Up to `max` cities for what was typed: names starting with it first, then names containing
 * it, the bigger cities first. With nothing typed, the biggest cities.
 * @returns [{ name, value }] where value is "City|Country" in English (what the prayer-times API takes)
 */
export function findCities(typed, lang = "en", max = 25) {
  const q = fold(typed);
  const starts = [];
  const inside = [];
  for (const c of CITIES) {
    if (!q) starts.push(c);
    else if (c.keys.some((k) => k.startsWith(q) || k.split(/[\s-]/).some((w) => w.startsWith(q)))) starts.push(c);
    else if (q.length > 2 && c.keys.some((k) => k.includes(q))) inside.push(c);
    if (starts.length >= max) break;
  }
  return [...starts, ...inside].slice(0, max).map((c) => ({
    name: `${localName(c, lang)}, ${countryName(c.c, lang)}`.slice(0, 100),
    value: `${c.n}|${countryName(c.c, "en")}`.slice(0, 100),
  }));
}

/** A city option's value: "City|Country" from a suggestion, or whatever was typed */
export function splitCity(value, country = "") {
  const [city, picked] = String(value ?? "").split("|");
  return { city: city.trim(), country: String(country || picked || "").trim() };
}
