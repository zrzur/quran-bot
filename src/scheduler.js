// Automatic posts per server: azkar, duas and ayahs every N minutes, adhan notices at the
// prayer times of a city, and the morning and evening azkar after Fajr and Asr.
import { AUTO_AZKAR, AUTO_DUAS, MORNING_EVENING } from "./azkar.js";
import { ADHAN, localParts, minutes } from "./prayer.js";
import { adhanPost, ayahPost, dhikrPost, jumuahView, morningEveningPost } from "./views.js";
import { radio } from "./reciters.js";
import { LANGS } from "./i18n.js";

export const FEATURES = ["azkar", "duas", "ayat"];
/** Allowed intervals in minutes */
export const EVERY = [15, 30, 60, 120, 180, 360, 720, 1440];
/** Minutes after Fajr / Asr for the morning / evening azkar */
const AZKAR_AFTER = 15;
/** A notice is still sent this many minutes late (after a restart, a slow tick) */
const GRACE = 10;
/** Friday: Al-Kahf this long after sunrise, the sunnahs before Dhuhr, the hour before Maghrib */
const KAHF_AFTER_SUNRISE = 30;
const SUNAN_BEFORE = 60;
const HOUR_BEFORE = 60;
/** Saudi Quran Radio (mp3quran.net radio id), which carries the prayers of Makkah */
export const KHUTBAH_RADIO = "r109082";
const MAKKAH = { city: "Makkah", country: "Saudi Arabia", method: 4 };
/** Minutes around Makkah's Dhuhr on Friday: the khutbah and the prayer */
const KHUTBAH_BEFORE = 20;
const KHUTBAH_AFTER = 45;

export class Scheduler {
  constructor({
    client, store, quran, azkar, prayer, log = console,
    withCard = async (build) => build(false), stationFor = () => null, kahfAudio = () => null,
  }) {
    Object.assign(this, { withCard, stationFor, kahfAudio });
    Object.assign(this, { client, store, quran, azkar, prayer, log });
    this.timer = null;
    this.busy = false;
  }

  start(everyMs = 30_000) {
    this.timer = setInterval(() => void this.tick(), everyMs);
    setTimeout(() => void this.tick(), 5000);
  }

  stop() {
    clearInterval(this.timer);
  }

  /** The other languages' rooms of a server: [{ lang, channels: { ayat, azkar, duas, prayer } }] */
  mirrors(serverId) {
    return (this.store.get(serverId, "mirrors", []) ?? []).filter((m) => LANGS.includes(m?.lang));
  }

  /** Post the same thing in each other language's room of this kind */
  async #mirror(server, room, what, make) {
    for (const m of this.mirrors(server)) {
      const channel = m.channels?.[room];
      if (!channel) continue;
      const message = await make(m.lang);
      if (message) await this.#post(server, channel, message, `${what} ${m.lang}`);
    }
  }

  lang(serverId) {
    const lang = this.store.get(serverId, "lang", "ar");
    return LANGS.includes(lang) ? lang : "ar";
  }

  async #post(serverId, channel, message, what) {
    try {
      await this.client.send(channel, message);
      return true;
    } catch (error) {
      this.log.warn(`[${serverId}] could not post ${what} in ${channel}: ${error.message}`);
      return false;
    }
  }

  async tick(now = new Date()) {
    if (this.busy || !this.quran.ready) return;
    this.busy = true;
    try {
      for (const feature of FEATURES) {
        for (const { server, value } of this.store.all(`auto:${feature}`)) {
          if (!value?.channel || !value.every) continue;
          if (now - (value.last ?? 0) < value.every * 60_000) continue;
          // save first: a failing channel is tried again next interval, not every tick
          this.store.patch(server, `auto:${feature}`, { last: now.getTime() });
          const picked = await this.pick(feature);
          if (!picked) continue;
          const message = await this.build(feature, this.lang(server), picked);
          if (!message) continue;
          if (value.role) message.content = `<@&${value.role}>`;
          await this.#post(server, value.channel, message, feature);
          await this.#mirror(server, feature, feature, (lang) => this.build(feature, lang, picked));
        }
      }
      for (const { server, value } of this.store.all("adhan")) {
        if (value?.channel && value.city) await this.#adhan(server, value, now);
      }
      for (const { server, value } of this.store.all("jumuah")) {
        if (value?.channel && value.city) await this.#jumuah(server, value, now);
      }
      await this.#khutbah(now);
    } catch (error) {
      this.log.error(`scheduler: ${error?.stack ?? error}`);
    } finally {
      this.busy = false;
    }
  }

  /** What to post: one pick, so every language posts the same ayah or dhikr */
  async pick(feature) {
    if (feature === "ayat") return this.quran.random();
    return this.azkar.random(feature === "duas" ? AUTO_DUAS : AUTO_AZKAR);
  }

  async build(feature, lang, picked = null) {
    picked ??= await this.pick(feature);
    if (!picked) return null;
    if (feature === "ayat") {
      return this.withCard((card) => ayahPost(this.quran, picked.surah, picked.ayah, lang, card));
    }
    return this.withCard((card) => dhikrPost(picked.chapter, picked.item, lang, feature === "duas" ? "duaTitle" : "dhikrTitle", card));
  }

  /** Prayer times of a city for its own today (the cache may still hold yesterday) */
  async #today(server, cfg, now) {
    let times;
    try {
      times = await this.prayer.forCity({ city: cfg.city, country: cfg.country, method: cfg.method });
    } catch (error) {
      this.log.warn(`[${server}] prayer times: ${error.message}`);
      return null;
    }
    const { day } = localParts(times.timezone, now);
    if (times.gregorian && times.gregorian.split("-").reverse().join("-") !== day) {
      try {
        times = await this.prayer.forCity({ city: cfg.city, country: cfg.country, method: cfg.method, day });
      } catch {
        return null;
      }
    }
    return times;
  }

  /** The keys of `list` whose minute has come (within GRACE) and that were not sent today */
  #due(list, nowMin, sent) {
    return list.filter(({ key, at }) => nowMin >= at && nowMin - at <= GRACE && !sent.has(key));
  }

  async #adhan(server, cfg, now) {
    const times = await this.#today(server, cfg, now);
    if (!times) return;
    const { day, time } = localParts(times.timezone, now);
    const nowMin = minutes(time);
    const lang = this.lang(server);
    const sent = new Set(cfg.sent?.day === day ? cfg.sent.keys : []);
    const list = ADHAN.map((prayer) => ({ key: prayer, at: minutes(times.timings[prayer]), kind: "adhan" }));
    if (cfg.morningEvening) {
      list.push({ key: "morning", at: minutes(times.timings.Fajr) + AZKAR_AFTER, kind: "azkar", evening: false });
      list.push({ key: "evening", at: minutes(times.timings.Asr) + AZKAR_AFTER, kind: "azkar", evening: true });
    }
    const due = this.#due(list, nowMin, sent);
    if (!due.length) return;
    for (const { key } of due) sent.add(key);
    this.store.patch(server, "adhan", { sent: { day, keys: [...sent] } });
    for (const { kind, key, evening } of due) {
      if (kind === "adhan") {
        const message = await this.withCard((card) => adhanPost(key, cfg.city, lang, cfg.role, times.timings[key], card));
        await this.#post(server, cfg.channel, message, `adhan ${key}`);
        await this.#mirror(server, "prayer", `adhan ${key}`, (l) => this.withCard((card) => adhanPost(key, cfg.city, l, null, times.timings[key], card)));
      } else {
        const chapter = this.azkar.chapter(MORNING_EVENING);
        const items = await this.azkar.items(MORNING_EVENING).catch(() => []);
        if (chapter && items.length) {
          const message = await this.withCard((card) => morningEveningPost(chapter, items, lang, evening, card));
          await this.#post(server, cfg.channel, message, `${key} azkar`);
          await this.#mirror(server, "prayer", `${key} azkar`, (l) => this.withCard((card) => morningEveningPost(chapter, items, l, evening, card)));
        }
      }
    }
  }

  // ---- Friday ----------------------------------------------------------------------------------

  /** Al-Kahf after sunrise, the sunnahs an hour before the Friday prayer, the hour before Maghrib */
  async #jumuah(server, cfg, now) {
    const times = await this.#today(server, cfg, now);
    if (!times || !isFriday(times.timezone, now)) return;
    const { day, time } = localParts(times.timezone, now);
    const nowMin = minutes(time);
    const sent = new Set(cfg.sent?.day === day ? cfg.sent.keys : []);
    const due = this.#due(
      [
        { key: "kahf", at: minutes(times.timings.Sunrise) + KAHF_AFTER_SUNRISE },
        { key: "sunan", at: minutes(times.timings.Dhuhr) - SUNAN_BEFORE },
        { key: "hour", at: minutes(times.timings.Maghrib) - HOUR_BEFORE },
      ],
      nowMin,
      sent,
    );
    if (!due.length) return;
    for (const { key } of due) sent.add(key);
    this.store.patch(server, "jumuah", { sent: { day, keys: [...sent] } });
    const lang = this.lang(server);
    const ctx = { kahfAudio: this.kahfAudio(server), time: times.timings.Dhuhr, city: cfg.city };
    for (const { key } of due) {
      const message = await this.withCard((card) => jumuahView(this.quran, key, lang, ctx, card));
      if (cfg.role) message.content = `<@&${cfg.role}>`;
      await this.#post(server, cfg.channel, message, `friday ${key}`);
      await this.#mirror(server, "prayer", `friday ${key}`, (l) => this.withCard((card) => jumuahView(this.quran, key, l, ctx, card)));
    }
  }

  /**
   * The Friday prayer from Makkah, live in the voice rooms of the servers that asked for it:
   * from a little before Makkah's Dhuhr until the prayer is over.
   */
  async #khutbah(now) {
    const wanted = this.store.all("jumuah").filter(({ value }) => value?.khutbah);
    let live = null;
    if (wanted.length) {
      try {
        const makkah = await this.prayer.forCity(MAKKAH);
        if (isFriday(makkah.timezone, now)) {
          const nowMin = minutes(localParts(makkah.timezone, now).time);
          const dhuhr = minutes(makkah.timings.Dhuhr);
          const station = radio(KHUTBAH_RADIO);
          if (station && nowMin >= dhuhr - KHUTBAH_BEFORE && nowMin < dhuhr + KHUTBAH_AFTER) {
            live = { url: station.url, key: "jumuah" };
          }
        }
      } catch (error) {
        this.log.warn(`Makkah prayer times: ${error.message}`);
        return;
      }
    }
    for (const { server, value } of this.store.all("jumuah")) {
      const station = this.stationFor(server);
      if (!station) continue;
      station.setLive(value?.khutbah && station.state.enabled && station.state.channelId ? live : null);
    }
  }
}

/** Is it Friday in this time zone? */
export function isFriday(timeZone, now = new Date()) {
  return new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone }).format(now) === "Fri";
}
