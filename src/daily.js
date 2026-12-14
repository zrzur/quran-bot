// The daily Quran videos (proposal 0039): at set times each day the bot makes a video (a passage
// from passages.js, the next reciter in turn, nature footage) and then either
//  - posts it in a Zrzur review channel with Publish / Make another / Skip buttons, and publishes
//    it on the social accounts only when a reviewer presses Publish (VIDEO_REVIEW_CHANNEL), or
//  - publishes it at once (VIDEO_AUTO_PUBLISH=true, no review channel).
// Without either it makes nothing. Its state (the order of the passages, what was made and
// published, TikTok's latest refresh token) is kept in the bot's database under "_bot".
import { readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from "@zrzur/sdk/bot";
import { caption as videoCaption, makeVideo, platformCaptions, VIDEO_RECITERS } from "./video.js";
import { HOLY_THEMES, NIGHT_THEMES, SCENE_THEMES, THEMES } from "./footage.js";
import { PASSAGES, passageId, seasonal } from "./passages.js";
import { publishEverywhere } from "./social.js";
import { surahName, t } from "./i18n.js";

export const BOT = "_bot";
const KEY = "videos";
/** A slot missed (the bot was down) is still run this many minutes late, not later */
const LATE = 180;
/** A video waiting for review is dropped after this long */
const PENDING_DAYS = 3;

/** The settings from the environment (README, "Daily videos") */
export function videoConfig(env = process.env) {
  const list = (v) => String(v ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  const reciters = list(env.VIDEO_RECITERS).filter((r) => VIDEO_RECITERS[r]);
  return {
    times: list(env.VIDEO_TIMES ?? "20:00").filter((x) => /^([01]\d|2[0-3]):[0-5]\d$/.test(x)),
    tz: env.VIDEO_TZ ?? "Asia/Riyadh",
    review: env.VIDEO_REVIEW_CHANNEL || null,
    reviewers: list(env.VIDEO_REVIEWERS),
    auto: env.VIDEO_AUTO_PUBLISH === "true",
    lang: env.VIDEO_LANG ?? "ar",
    reciters: reciters.length ? reciters : Object.keys(VIDEO_RECITERS),
    brand: env.VIDEO_BRAND === "none" ? null : (env.VIDEO_BRAND ?? "zrzur.com"),
    style: env.VIDEO_STYLE === "day" ? "day" : "night",
    // the day's set to post (Maher, 2026-12-14): made at VIDEO_SET_TIME, one video for each
    // posting time, sent together with captions for TikTok, Instagram and Facebook
    setTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(env.VIDEO_SET_TIME ?? "05:00") ? (env.VIDEO_SET_TIME ?? "05:00") : null,
    postTimes: list(env.VIDEO_POST_TIMES ?? "07:00,13:00,21:00").filter((x) => /^([01]\d|2[0-3]):[0-5]\d$/.test(x)),
    // a video every so many minutes, day and night (0: only at the times above)
    every: Math.max(0, Number(env.VIDEO_EVERY_MINUTES ?? 0) || 0),
  };
}

/** "07:30" → 450 */
export const minutesOf = (time) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

/** A set video's message: its place and time, then a caption per platform to copy */
export function setMessage(entry, lang, captions) {
  const block = (name, text) => `**${name}**\n\`\`\`\n${text}\n\`\`\``;
  return [
    `**${t("vidSetItem", lang, { n: entry.slot.n, of: entry.slot.of, time: entry.slot.time })}** · ${passageId([entry.surah, entry.from, entry.to])} · ${VIDEO_RECITERS[entry.reciter]} · ${entry.seconds.toFixed(0)} s`,
    block("TikTok", captions.tiktok),
    block("Instagram", captions.instagram),
    block("Facebook", captions.facebook),
  ].join("\n\n");
}

/** The day and the minute of the day in a time zone */
export function localNow(tz, date = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(date).map((x) => [x.type, x.value]),
  );
  return { day: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

/** The slot ("2026-12-13 20:00") due now and not yet run, or null */
export function dueSlot(times, now, done = []) {
  for (const time of times) {
    const [h, m] = time.split(":").map(Number);
    const late = now.minutes - (h * 60 + m);
    const slot = `${now.day} ${time}`;
    if (late >= 0 && late <= LATE && !done.includes(slot)) return slot;
  }
  return null;
}

/** The passages in a shuffled order, the same order until all were used */
export function shuffled(n, random = Math.random) {
  const order = Array.from({ length: n }, (_, k) => k);
  for (let k = n - 1; k > 0; k--) {
    const j = Math.floor(random() * (k + 1));
    [order[k], order[j]] = [order[j], order[k]];
  }
  return order;
}

/** The YouTube title of a video */
export function titleFor(surah, from, to, reciter, lang = "en") {
  const range = from === to ? `${from}` : `${from}-${to}`;
  const name = lang === "ar" ? `سورة ${surahName(surah, "ar")}` : `Surah ${surahName(surah, lang)} ${surah}:${range}`;
  return `${name} · ${VIDEO_RECITERS[reciter]} #Shorts`;
}

export class DailyVideos {
  constructor({ client, store, quran, footage, platforms = [], config = videoConfig(), work, log = console, ffmpeg, ffprobe, now = () => new Date(), uiLang = () => "ar", galleries = () => [] }) {
    // galleries: the videos rooms of the servers that have the whole Quran setup (/setup server)
    Object.assign(this, { client, store, quran, footage, platforms, config, work, log, ffmpeg, ffprobe, now, uiLang, galleries });
    this.busy = false;
    this.timer = null;
  }

  /** On when it can do something with what it makes */
  get enabled() {
    return (this.config.times.length > 0 || this.config.every > 0) && Boolean(this.config.review || (this.config.auto && (this.platforms.length || this.galleries().length)));
  }

  get state() {
    return this.store.get(BOT, KEY, null) ?? { order: [], pos: 0, reciter: 0, done: [], pending: {}, history: [] };
  }

  save(state) {
    this.store.set(BOT, KEY, state);
  }

  start(everyMs = 60_000) {
    if (!this.enabled) {
      this.log.info?.("daily videos: off (set VIDEO_REVIEW_CHANNEL, or VIDEO_AUTO_PUBLISH=true with a platform)");
      return;
    }
    this.log.info?.(`daily videos: ${this.config.times.join(", ")} ${this.config.tz}, ${this.config.review ? `review in ${this.config.review}` : "published at once"}, on ${this.platforms.map((p) => p.name).join(", ") || "no platform yet"}`);
    this.timer = setInterval(() => void this.tick(), everyMs);
    setTimeout(() => void this.tick(), 20_000);
  }

  stop() {
    clearInterval(this.timer);
  }

  async tick() {
    if (this.busy) return;
    const state = this.state;
    const local = localNow(this.config.tz, this.now());
    if (this.config.setTime && this.config.postTimes.length && state.setDay !== local.day && local.minutes >= minutesOf(this.config.setTime)) {
      // the day counts once the set is made: a restart halfway makes it again, and a set that
      // finds a video still rendering waits for the next minute
      if ((await this.makeSet()) !== null) {
        const after = this.state;
        after.setDay = local.day;
        this.save(after);
      }
      return;
    }
    const slot = dueSlot(this.config.times, local, state.done);
    // between the times: one every `every` minutes, counted from the last one made
    const due = !slot && this.config.every > 0 && this.now().getTime() - (state.last ?? 0) >= this.config.every * 60_000;
    if (!slot && !due) return this.#expire(state);
    if (due) {
      state.last = this.now().getTime();
      this.save(state);
      await this.run("every");
      return;
    }
    // marked before the work, so a failing video does not run again and again
    state.done = [...state.done, slot].slice(-30);
    this.save(state);
    await this.run(slot);
  }

  /** The day's set: a video for each posting time, announced, then each with its captions */
  async makeSet() {
    if (this.busy || !this.config.review) return null;
    this.busy = true;
    const lang = this.uiLang();
    const times = this.config.postTimes;
    const made = [];
    try {
      await this.client.messages.send(this.config.review, { content: `## ${t("vidSetHeader", lang, { n: times.length, times: times.join(" · ") })}` });
      for (const [k, time] of times.entries()) {
        try {
          const entry = await this.#make(`set ${k + 1}`);
          entry.slot = { n: k + 1, of: times.length, time };
          const state = this.state;
          if (state.pending[entry.id]) state.pending[entry.id].slot = entry.slot;
          this.save(state);
          await this.#ask(entry);
          made.push(entry);
        } catch (error) {
          this.log.error?.(`daily set ${k + 1}: ${error.message}`);
        }
      }
    } finally {
      this.busy = false;
      if (this.clips?.length) setTimeout(() => void this.#drainClips(), 0);
    }
    return made;
  }

  /**
   * A clip the owner sent (the studio room): made into a video as long as the clip, at least
   * 12 seconds, and sent for review like the others. One at a time, in order.
   */
  fromClip(clip) {
    (this.clips ??= []).push(clip);
    void this.#drainClips();
  }

  async #drainClips() {
    while (this.clips?.length && !this.busy) {
      const clip = this.clips.shift();
      try {
        await this.run("clip", clip);
      } catch (error) {
        this.log.warn?.(`daily video from a clip: ${error.message}`);
      } finally {
        await rm(clip.file, { force: true });
      }
    }
  }

  /** Make one video and send it for review or publish it. @returns the entry */
  async run(reason = "by hand", clip = null) {
    if (this.busy) return null;
    this.busy = true;
    try {
      const entry = await this.#make(reason, clip);
      if (this.config.review) await this.#ask(entry);
      else if (this.config.auto) await this.publish(entry.id);
      return entry;
    } catch (error) {
      this.log.error?.(`daily video (${reason}): ${error.stack ?? error.message}`);
      return null;
    } finally {
      this.busy = false;
      // clips that came in meanwhile go first
      if (this.clips?.length) setTimeout(() => void this.#drainClips(), 0);
    }
  }

  async #make(reason, clip = null) {
    const state = this.state;
    if (!state.order?.length || state.pos >= state.order.length) Object.assign(state, { order: shuffled(PASSAGES.length), pos: 0 });
    // three videos in five take ayahs of the season (the Hijri month's, winter's), never one of
    // the last dozen; the others go through all the passages in turn
    const season = seasonal(this.now()).filter((p) => !(state.recent ?? []).includes(passageId(p)));
    const fromSeason = season.length > 0 && (state.turn ?? 0) % 5 < 3;
    state.turn = (state.turn ?? 0) + 1;
    const [surah, from, to] = fromSeason ? season[Math.floor(Math.random() * season.length)] : PASSAGES[state.order[state.pos] % PASSAGES.length];
    if (!fromSeason) state.pos += 1;
    state.recent = [...(state.recent ?? []), passageId([surah, from, to])].slice(-12);
    let reciter = this.config.reciters[state.reciter % this.config.reciters.length];
    state.reciter += 1;
    // the night style for every video (Maher, 2026-12-13: "always like this"): rain or snow at
    // night, a few small words at a time; VIDEO_STYLE=day brings the old look back
    const style = this.config.style ?? "night";
    this.save(state);

    const themes = style === "night" ? [...NIGHT_THEMES, ...SCENE_THEMES] : THEMES;
    const any = (list) => list[Math.floor(Math.random() * list.length)];
    // one video in five from Makkah or Madinah
    const holy = style === "night" && Math.random() < 0.2;
    const theme = holy ? any(HOLY_THEMES) : any(themes);
    if (this.footage) {
      this.footage.rejected = new Set(state.rejected ?? []);
      this.footage.recent = new Set((state.clips ?? []).slice(-30));
    }
    // clips a reviewer turned down are never taken again, nor the last ones used
    for (const key of [...(state.rejected ?? []), ...(state.clips ?? [])]) this.footage.used?.add(key);
    const bg = clip
      ? { file: clip.file, still: false, credit: null, theme: "clip", key: null }
      : await this.footage.pick({ theme, minSeconds: 8 }).then((got) => (holy && got.still ? this.footage.pick({ theme: any(themes), minSeconds: 8 }) : got));
    if (bg.key) {
      const after = this.state;
      after.clips = [...(after.clips ?? []), bg.key].slice(-700);
      this.save(after);
    }
    // a clip's video is as long as the clip (at least 12 s): its ayahs end with it
    const maxSeconds = clip ? Math.max(12, Math.round(clip.seconds) + 2) : 60;
    const id = `${Date.now().toString(36)}`;
    const out = join(this.work, `quran-${id}.mp4`);
    const make = (who) => makeVideo({
      quran: this.quran, surah, from, to, reciter: who, background: bg.file, still: bg.still, lang: this.config.lang, style: bg.still ? "day" : style, light: bg.light ?? null,
      brand: this.config.brand, work: join(this.work, `parts-${id}`), out, maxSeconds,
      ffmpeg: this.ffmpeg, ffprobe: this.ffprobe, log: this.log,
    });
    let made = await make(reciter);
    // a slow (mujawwad) recitation too long for the whole passage: a quicker one, not a cut passage
    if (made.to < to && reciter !== "ar.alafasy" && !clip) {
      this.log.info?.(`daily video: ${passageId([surah, from, to])} too long with ${reciter}, made with ar.alafasy`);
      reciter = "ar.alafasy";
      made = await make(reciter);
    }
    await rm(join(this.work, `parts-${id}`), { recursive: true, force: true });
    if (made.to < to) this.log.warn?.(`daily video: ${passageId([surah, from, to])} cut at ayah ${made.to} (too long)`);
    const caption = [made.caption, bg.credit, "zrzur.com"].filter(Boolean).join("\n");
    const entry = {
      id, file: out, surah, from, to: made.to, reciter, style: made.style, seconds: made.seconds, theme: bg.theme, credit: bg.credit, clip: bg.key ?? null,
      caption, title: titleFor(surah, from, made.to, reciter, this.config.lang), made: Date.now(), reason, from_clip: Boolean(clip),
    };
    const next = this.state;
    next.pending = { ...next.pending, [id]: entry };
    this.save(next);
    this.log.info?.(`daily video ${id}: ${passageId([surah, from, made.to])}, ${VIDEO_RECITERS[reciter]}, ${made.seconds.toFixed(1)} s, ${bg.credit ?? bg.theme}`);
    return entry;
  }

  /** The review message: the video, its caption, the buttons */
  async #ask(entry) {
    const data = await readFile(entry.file);
    const lang = this.uiLang();
    const rooms = this.galleries().length;
    const where = [...(rooms ? [`Zrzur ×${rooms}`] : []), ...this.platforms.map((p) => p.name)].join(", ") || t("vidNoPlatform", lang);
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`video:publish:${entry.id}`).setLabel(t("vidPublish", lang, { where })).setStyle(ButtonStyle.Success).setDisabled(!this.platforms.length && !rooms),
      new ButtonBuilder().setCustomId(`video:again:${entry.id}`).setLabel(t("vidAnother", lang)).setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(`video:skip:${entry.id}`).setLabel(t("vidSkip", lang)).setStyle(ButtonStyle.Danger),
    );
    const sent = await this.client.messages.send(this.config.review, {
      content: entry.slot ? setMessage(entry, lang, platformCaptions(this.quran, entry.surah, entry.from, entry.to, entry.reciter, this.config.lang))
        : `**${t(entry.from_clip ? "vidFromClip" : "vidToday", lang)}** · ${passageId([entry.surah, entry.from, entry.to])} · ${VIDEO_RECITERS[entry.reciter]} · ${entry.seconds.toFixed(0)} s\n\n${entry.caption}`,
      files: [{ name: `quran-${entry.surah}-${entry.from}.mp4`, data }],
      components: [row],
    });
    const state = this.state;
    if (state.pending[entry.id]) state.pending[entry.id].message = sent?._id ?? null;
    this.save(state);
  }

  /** Publish a made video everywhere. @returns the results per platform */
  async publish(id) {
    const state = this.state;
    const entry = state.pending[id];
    if (!entry) return null;
    delete state.pending[id];
    this.save(state);
    const results = await publishEverywhere(this.platforms, { file: entry.file, caption: entry.caption, title: entry.title, tags: ["Quran", "القرآن", "Islam", "تلاوة"] });
    // and in every server with the whole Quran setup, in its videos room
    const rooms = this.galleries();
    if (rooms.length) {
      const data = await readFile(entry.file);
      let ok = 0;
      for (const item of rooms) {
        // a room is an id, or { channel, lang } in a server with a room per language
        const room = item?.channel ?? item;
        const text = item?.lang && item.lang !== "ar" ? videoCaption(this.quran, entry.surah, entry.from, entry.to, entry.reciter, item.lang) : entry.caption;
        try {
          await this.client.messages.send(room, { content: text.split("\n#")[0].trim(), files: [{ name: `quran-${entry.surah}-${entry.from}.mp4`, data }] });
          ok += 1;
        } catch (error) {
          this.log.warn?.(`daily video ${id}: room ${room}: ${error.message}`);
        }
      }
      results.unshift(ok ? { platform: "Zrzur", ok: true, id: `${ok}/${rooms.length}`, url: `${ok}/${rooms.length} servers` } : { platform: "Zrzur", ok: false, error: "no videos room took it" });
    }
    for (const r of results) {
      if (r.ok) this.log.info?.(`daily video ${id}: on ${r.platform} ${r.url ?? r.id}${r.privacy ? ` (${r.privacy})` : ""}`);
      else this.log.error?.(`daily video ${id}: ${r.platform} failed: ${r.error}`);
    }
    const after = this.state;
    after.history = [...(after.history ?? []), { id, passage: passageId([entry.surah, entry.from, entry.to]), reciter: entry.reciter, at: Date.now(), results }].slice(-200);
    this.save(after);
    // a failed platform keeps the file for a retry by hand; otherwise it goes
    if (results.every((r) => r.ok)) await rm(entry.file, { force: true });
    return results;
  }

  async skip(id) {
    const state = this.state;
    const entry = state.pending[id];
    if (!entry) return false;
    delete state.pending[id];
    this.save(state);
    await rm(entry.file, { force: true });
    return true;
  }

  /** May this person press the review buttons? The listed reviewers, or the reviewer role, or Manage Channel */
  mayReview(i, canManage) {
    if (this.config.reviewers.length) return this.config.reviewers.includes(i.user?.id);
    const roles = i.member?.roles ?? [];
    return Boolean(this.config.reviewRole && [...(roles.cache?.keys?.() ?? roles)].includes(this.config.reviewRole)) || canManage(i);
  }

  /** The review buttons: video:publish|again|skip:<id> */
  async onButton(i, canManage) {
    const [, action, id] = String(i.customId).split(":");
    const lang = this.uiLang();
    if (!this.mayReview(i, canManage)) return i.reply({ content: t("vidReviewersOnly", lang), ephemeral: true });
    const entry = this.state.pending[id];
    const who = `<@${i.user.id}>`;
    if (!entry) return i.update({ components: [], content: `${i.message?.content ?? ""}\n\n_${t("vidGone", lang)}_` });
    if (action === "skip") {
      await this.skip(id);
      return i.update({ components: [], content: `${i.message?.content ?? ""}\n\n**${t("vidSkipped", lang, { user: who })}**` });
    }
    if (action === "again") {
      // the footage was the likely reason: never again
      if (entry.clip != null) {
        const state = this.state;
        state.rejected = [...new Set([...(state.rejected ?? []), entry.clip])].slice(-500);
        this.save(state);
      }
      await this.skip(id);
      await i.update({ components: [], content: `${i.message?.content ?? ""}\n\n**${t("vidMaking", lang, { user: who })}**` });
      void this.run("another");
      return;
    }
    if (action === "publish") {
      await i.update({ components: [], content: `${i.message?.content ?? ""}\n\n**${t("vidPublishing", lang, { user: who })}**` });
      const results = (await this.publish(id)) ?? [];
      const lines = results.map((r) => (r.ok ? `✓ ${r.platform}: ${r.url ?? r.id}${r.privacy === "SELF_ONLY" ? ` (${t("vidPrivate", lang)})` : ""}` : `✗ ${r.platform}: ${r.error.slice(0, 200)}`));
      await this.client.messages.send(this.config.review, { content: lines.join("\n") || t("vidNoPlatform", lang), replyTo: entry.message ? [{ id: entry.message }] : undefined }).catch((error) => this.log.warn?.(`daily video report: ${error.message}`));
    }
  }

  /** Videos left waiting for review too long go */
  async #expire(state) {
    const old = Object.values(state.pending ?? {}).filter((e) => Date.now() - e.made > PENDING_DAYS * 86_400_000);
    for (const e of old) await this.skip(e.id);
  }

  /** For /video status */
  summary() {
    const s = this.state;
    const last = (s.history ?? []).at(-1);
    return {
      enabled: this.enabled, times: this.config.times, tz: this.config.tz, review: this.config.review, auto: this.config.auto,
      platforms: this.platforms.map((p) => p.name), waiting: Object.keys(s.pending ?? {}).length,
      published: (s.history ?? []).length, last, left: Math.max(0, (s.order?.length ?? PASSAGES.length) - (s.pos ?? 0)),
    };
  }
}

