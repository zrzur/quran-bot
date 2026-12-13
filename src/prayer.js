// Prayer times by city (api.aladhan.com) and the Hijri date (Umm al-Qura, from Intl).
export const PRAYERS = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];
/** The five prayers that get an adhan notice */
export const ADHAN = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];

/** Calculation methods of aladhan.com that people ask for most */
export const METHODS = [
  { id: 4, name: "Umm al-Qura, Makkah" },
  { id: 3, name: "Muslim World League" },
  { id: 5, name: "Egyptian General Authority of Survey" },
  { id: 2, name: "ISNA, North America" },
  { id: 1, name: "University of Islamic Sciences, Karachi" },
  { id: 8, name: "Gulf Region" },
  { id: 9, name: "Kuwait" },
  { id: 10, name: "Qatar" },
  { id: 11, name: "Majlis Ugama Islam Singapura" },
  { id: 12, name: "Union des Organisations Islamiques de France" },
  { id: 13, name: "Diyanet İşleri Başkanlığı, Turkey" },
  { id: 14, name: "Spiritual Administration of Muslims of Russia" },
  { id: 16, name: "Dubai" },
  { id: 21, name: "Morocco" },
  { id: 23, name: "Jordan" },
];

/** "YYYY-MM-DD" and "HH:MM" of a moment in a time zone */
export function localParts(timeZone, date = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(date).map((p) => [p.type, p.value]),
  );
  return { day: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

/** Minutes since midnight of "HH:MM" */
export const minutes = (hhmm) => {
  const [h, m] = String(hhmm).slice(0, 5).split(":").map(Number);
  return h * 60 + m;
};

/** Hijri date (Umm al-Qura) in a language */
export function hijri(date = new Date(), lang = "ar", timeZone) {
  const locale = lang === "ar" ? "ar-SA" : lang === "zh-Hans" ? "zh-Hans" : lang;
  return new Intl.DateTimeFormat(`${locale}-u-ca-islamic-umalqura`, {
    day: "numeric", month: "long", year: "numeric", weekday: "long", ...(timeZone ? { timeZone } : {}),
  }).format(date);
}

export class PrayerTimes {
  constructor({ log = console, fetchImpl = fetch } = {}) {
    this.log = log;
    this.fetch = fetchImpl;
    this.cache = new Map(); // `${city}|${country}|${method}|${day}` → result
  }

  /**
   * Today's times for a city: { timings: { Fajr: "05:05", … }, timezone, city, country, method }.
   * `day` is "YYYY-MM-DD" in the city's own zone (omit for today).
   */
  async forCity({ city, country = "", method = 4, day }) {
    const key = `${city}|${country}|${method}|${day ?? "today"}`.toLowerCase();
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < 6 * 3600 * 1000) return hit.value;
    const params = new URLSearchParams({ city, country, method: String(method) });
    const date = day ? day.split("-").reverse().join("-") : "";
    const url = `https://api.aladhan.com/v1/timingsByCity${date ? `/${date}` : ""}?${params}`;
    const res = await this.fetch(url);
    const body = await res.json().catch(() => ({}));
    if (!res.ok || body.code !== 200) throw new Error(`no prayer times for "${city}" (${body.data ?? res.status})`);
    const d = body.data;
    const timings = Object.fromEntries(PRAYERS.map((p) => [p, String(d.timings[p]).slice(0, 5)]));
    const value = {
      timings,
      timezone: d.meta.timezone,
      city,
      country,
      method: d.meta.method?.name ?? String(method),
      gregorian: d.date.gregorian.date,
      hijri: `${d.date.hijri.day} ${d.date.hijri.month.ar} ${d.date.hijri.year}`,
    };
    this.cache.set(key, { at: Date.now(), value });
    if (this.cache.size > 2000) this.cache.delete(this.cache.keys().next().value);
    return value;
  }

  /** The next prayer from now in that zone: { name, time, inMinutes } */
  static next(result, now = new Date()) {
    const { time } = localParts(result.timezone, now);
    const nowMin = minutes(time);
    for (const name of ADHAN) {
      const at = minutes(result.timings[name]);
      if (at > nowMin) return { name, time: result.timings[name], inMinutes: at - nowMin };
    }
    const fajr = minutes(result.timings.Fajr);
    return { name: "Fajr", time: result.timings.Fajr, inMinutes: 24 * 60 - nowMin + fajr };
  }
}
