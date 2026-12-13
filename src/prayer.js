// Prayer times by city (api.aladhan.com) and the Hijri date (Umm al-Qura, from Intl).
export const PRAYERS = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];
/** The five prayers that get an adhan notice */
export const ADHAN = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];

/** Calculation methods of aladhan.com that people ask for most */
export const METHODS = [
  { id: 4, names: ["Umm al-Qura, Makkah", "أم القرى، مكة المكرمة", "Umm al-Qura, Mekka", "Umm al-Qura, La Mecque", "Umm al-Qura, La Meca", "Умм аль-Кура, Мекка", "乌姆古拉，麦加"] },
  { id: 3, names: ["Muslim World League", "رابطة العالم الإسلامي", "Islamische Weltliga", "Ligue islamique mondiale", "Liga Musulmana Mundial", "Всемирная исламская лига", "世界穆斯林联盟"] },
  { id: 5, names: ["Egyptian General Authority of Survey", "الهيئة المصرية العامة للمساحة", "Ägyptische Vermessungsbehörde", "Autorité générale égyptienne d'arpentage", "Autoridad General Egipcia de Topografía", "Египетское управление геодезии", "埃及测绘总局"] },
  { id: 2, names: ["ISNA, North America", "الجمعية الإسلامية لأمريكا الشمالية", "ISNA, Nordamerika", "ISNA, Amérique du Nord", "ISNA, Norteamérica", "ISNA, Северная Америка", "北美伊斯兰协会"] },
  { id: 1, names: ["University of Islamic Sciences, Karachi", "جامعة العلوم الإسلامية، كراتشي", "Universität der Islamischen Wissenschaften, Karatschi", "Université des sciences islamiques, Karachi", "Universidad de Ciencias Islámicas, Karachi", "Университет исламских наук, Карачи", "卡拉奇伊斯兰科学大学"] },
  { id: 8, names: ["Gulf Region", "منطقة الخليج", "Golfregion", "Région du Golfe", "Región del Golfo", "Регион Залива", "海湾地区"] },
  { id: 9, names: ["Kuwait", "الكويت", "Kuwait", "Koweït", "Kuwait", "Кувейт", "科威特"] },
  { id: 10, names: ["Qatar", "قطر", "Katar", "Qatar", "Catar", "Катар", "卡塔尔"] },
  { id: 11, names: ["Islamic Religious Council of Singapore", "المجلس الإسلامي في سنغافورة", "Islamischer Religionsrat Singapur", "Conseil religieux islamique de Singapour", "Consejo Religioso Islámico de Singapur", "Исламский совет Сингапура", "新加坡伊斯兰宗教理事会"] },
  { id: 12, names: ["Union of Islamic Organisations of France", "اتحاد المنظمات الإسلامية في فرنسا", "Union islamischer Organisationen Frankreichs", "Union des organisations islamiques de France", "Unión de Organizaciones Islámicas de Francia", "Союз исламских организаций Франции", "法国伊斯兰组织联盟"] },
  { id: 13, names: ["Diyanet, Turkey", "رئاسة الشؤون الدينية، تركيا", "Diyanet, Türkei", "Diyanet, Turquie", "Diyanet, Turquía", "Диянет, Турция", "土耳其宗教事务局"] },
  { id: 14, names: ["Spiritual Administration of Muslims of Russia", "الإدارة الدينية لمسلمي روسيا", "Geistliche Verwaltung der Muslime Russlands", "Administration spirituelle des musulmans de Russie", "Administración Espiritual de los Musulmanes de Rusia", "Духовное управление мусульман России", "俄罗斯穆斯林宗教管理局"] },
  { id: 16, names: ["Dubai", "دبي", "Dubai", "Dubaï", "Dubái", "Дубай", "迪拜"] },
  { id: 21, names: ["Morocco", "المغرب", "Marokko", "Maroc", "Marruecos", "Марокко", "摩洛哥"] },
  { id: 23, names: ["Jordan", "الأردن", "Jordanien", "Jordanie", "Jordania", "Иордания", "约旦"] },
];
const METHOD_LANGS = ["en", "ar", "de", "fr", "es", "ru", "zh-Hans"];
/** A calculation method's name in a language */
export function methodName(id, lang) {
  const m = METHODS.find((x) => x.id === Number(id));
  return m ? m.names[METHOD_LANGS.indexOf(lang)] ?? m.names[0] : null;
}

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
      methodId: Number(d.meta.method?.id ?? method),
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
