// Automatic posts per server: azkar, duas and ayahs every N minutes, adhan notices at the
// prayer times of a city, and the morning and evening azkar after Fajr and Asr.
import { AUTO_AZKAR, AUTO_DUAS, MORNING_EVENING } from "./azkar.js";
import { ADHAN, localParts, minutes } from "./prayer.js";
import { adhanPost, ayahPost, dhikrPost, morningEveningPost } from "./views.js";
import { LANGS } from "./i18n.js";

export const FEATURES = ["azkar", "duas", "ayat"];
/** Allowed intervals in minutes */
export const EVERY = [15, 30, 60, 120, 180, 360, 720, 1440];
/** Minutes after Fajr / Asr for the morning / evening azkar */
const AZKAR_AFTER = 15;
/** A notice is still sent this many minutes late (after a restart, a slow tick) */
const GRACE = 10;

export class Scheduler {
  constructor({ client, store, quran, azkar, prayer, log = console, withCard = async (build) => build(false) }) {
    this.withCard = withCard;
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
          const message = await this.build(feature, this.lang(server));
          if (!message) continue;
          if (value.role) message.content = `<@&${value.role}>`;
          await this.#post(server, value.channel, message, feature);
        }
      }
      for (const { server, value } of this.store.all("adhan")) {
        if (value?.channel && value.city) await this.#adhan(server, value, now);
      }
    } catch (error) {
      this.log.error(`scheduler: ${error?.stack ?? error}`);
    } finally {
      this.busy = false;
    }
  }

  async build(feature, lang) {
    if (feature === "ayat") {
      const at = this.quran.random();
      return ayahPost(this.quran, at.surah, at.ayah, lang);
    }
    const picked = await this.azkar.random(feature === "duas" ? AUTO_DUAS : AUTO_AZKAR);
    if (!picked) return null;
    return this.withCard((card) => dhikrPost(picked.chapter, picked.item, lang, feature === "duas" ? "duaTitle" : "dhikrTitle", card));
  }

  async #adhan(server, cfg, now) {
    let times;
    try {
      times = await this.prayer.forCity({ city: cfg.city, country: cfg.country, method: cfg.method });
    } catch (error) {
      this.log.warn(`[${server}] prayer times: ${error.message}`);
      return;
    }
    const { day, time } = localParts(times.timezone, now);
    // the cache holds "today" in the server's clock; ask again when the city's day changes
    if (times.gregorian && times.gregorian.split("-").reverse().join("-") !== day) {
      try {
        times = await this.prayer.forCity({ city: cfg.city, country: cfg.country, method: cfg.method, day });
      } catch {
        return;
      }
    }
    const nowMin = minutes(time);
    const lang = this.lang(server);
    const sent = new Set(cfg.sent?.day === day ? cfg.sent.keys : []);
    const due = [];
    for (const prayer of ADHAN) {
      const at = minutes(times.timings[prayer]);
      if (nowMin >= at && nowMin - at <= GRACE && !sent.has(prayer)) due.push(["adhan", prayer]);
    }
    if (cfg.morningEvening) {
      for (const [prayer, key, evening] of [["Fajr", "morning", false], ["Asr", "evening", true]]) {
        const at = minutes(times.timings[prayer]) + AZKAR_AFTER;
        if (nowMin >= at && nowMin - at <= GRACE && !sent.has(key)) due.push(["azkar", key, evening]);
      }
    }
    if (!due.length) return;
    for (const [kind, key] of due) sent.add(key);
    this.store.patch(server, "adhan", { sent: { day, keys: [...sent] } });
    for (const [kind, key, evening] of due) {
      if (kind === "adhan") {
        await this.#post(server, cfg.channel, adhanPost(key, cfg.city, lang, cfg.role), `adhan ${key}`);
      } else {
        const chapter = this.azkar.chapter(MORNING_EVENING);
        const items = await this.azkar.items(MORNING_EVENING).catch(() => []);
        if (chapter && items.length) {
          await this.#post(server, cfg.channel, morningEveningPost(chapter, items, lang, evening), `${key} azkar`);
        }
      }
    }
  }
}
