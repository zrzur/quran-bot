// Videos people send (Maher, 2026-12-13): in a server's inbox channel members post their own
// clips (nature, the sea, the sky); the bot takes each new one, removes its sound, puts a
// recitation and the ayahs on it as on the daily videos, and sends the result to the
// moderators' review channel. Approved, it is posted in the server's gallery channel with the
// sender named. Nothing of it leaves the server: the bot's social accounts post only its own
// videos, never a member's.
//
// Per server (store key "submissions"): { inbox, review, gallery, reviewRole?, perDay }.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from "@zrzur/sdk/bot";
import { duration, makeVideo, VIDEO_RECITERS } from "./video.js";
import { PASSAGES, THEMED, passageId } from "./passages.js";
import { sceneOf } from "./scene.js";
import { shuffled } from "./daily.js";
import { t } from "./i18n.js";

export const MAX_MB = 100;
export const MIN_SECONDS = 4;
export const MAX_SECONDS = 120;
const PER_DAY = 3;
/** A waiting video is dropped after this long */
const KEEP_DAYS = 7;
const VIDEO = /^video\/(mp4|quicktime|webm|x-m4v|x-matroska)$/i;
const VIDEO_NAME = /\.(mp4|mov|m4v|webm|mkv)$/i;

/** The video files of a message */
export function videosOf(message) {
  const list = [...(message.attachments?.values?.() ?? message.attachments ?? [])];
  return list.filter((a) => VIDEO.test(a.contentType ?? "") || VIDEO_NAME.test(a.name ?? ""));
}

/** The gallery of a language (one per language), else the server's one */
const galleryOf = (cfg, lang) => cfg.galleries?.[lang] ?? cfg.gallery;

export class Submissions {
  constructor({ client, store, quran, work, log = console, ffmpeg = "ffmpeg", ffprobe = "ffprobe", langOf, canManage, fetchImpl = fetch, brand = "zrzur.com", videoLang = "ar" }) {
    Object.assign(this, { client, store, quran, work, log, ffmpeg, ffprobe, langOf, canManage, fetch: fetchImpl, brand, videoLang });
    this.queue = [];
    this.running = false;
  }

  config(server) {
    return this.store.get(server, "submissions", null);
  }

  /** A new message anywhere: only videos in an inbox channel count */
  async onMessage(message) {
    const server = message.guildId;
    const cfg = server && this.config(server);
    if (!cfg || message.author?.bot) return;
    // each language has its own inbox; the reply and the video speak the inbox's language
    const lang = cfg.inboxes?.[message.channelId] ?? (message.channelId === cfg.inbox ? this.langOf(server) : null);
    if (!lang) return;
    const videos = videosOf(message);
    if (!videos.length) return;
    const user = message.author.id;

    // a few a day per person: the bot makes them one at a time
    const day = new Date().toISOString().slice(0, 10);
    const counts = this.store.get(server, "subcount", {});
    const today = counts.day === day ? counts : { day, users: {} };
    const used = today.users[user] ?? 0;
    const take = videos.slice(0, Math.max(0, (cfg.perDay ?? PER_DAY) - used));
    if (!take.length) return this.#reply(message, t("subLimit", lang, { n: cfg.perDay ?? PER_DAY }));
    const big = take.find((a) => a.size > MAX_MB * 2 ** 20);
    if (big) return this.#reply(message, t("subTooBig", lang, { mb: MAX_MB }));
    today.users[user] = used + take.length;
    this.store.set(server, "subcount", today);

    for (const a of take) this.queue.push({ server, channel: message.channelId, message: message.id, user, url: a.url, name: a.name, lang });
    const ahead = this.queue.length - take.length + (this.running ? 1 : 0);
    await this.#reply(message, `${t("subGot", lang, { user: `<@${user}>` })}${ahead > 0 ? ` ${t("subQueued", lang, { n: ahead })}` : ""}`);
    void this.#work();
  }

  async #reply(message, content, files = undefined) {
    try {
      await this.client.messages.send(message.channelId, { content, files, replyTo: [{ id: message.id, mention: false }] });
    } catch (error) {
      this.log.warn?.(`[${message.guildId}] submissions reply: ${error.message}`);
    }
  }

  /** Make whatever is waiting (for a dry run) */
  drain() {
    return this.#work();
  }

  async #work() {
    if (this.running) return;
    this.running = true;
    try {
      while (this.queue.length) {
        const job = this.queue.shift();
        try {
          await this.#make(job);
        } catch (error) {
          this.log.warn?.(`[${job.server}] submission ${job.message}: ${error.message}`);
          await this.#reply({ channelId: job.channel, id: job.message, guildId: job.server }, t(error.lengthProblem ? "subBadLength" : "subFailed", job.lang ?? this.langOf(job.server), { min: MIN_SECONDS, max: MAX_SECONDS }));
          await rm(join(this.work, `sub-${job.message}`), { recursive: true, force: true });
        }
      }
    } finally {
      this.running = false;
    }
  }

  /**
   * The next passage and reciter of a server: one about what the clip shows when its scene was
   * read (not one of the last few used there), else the next of all the passages in turn
   */
  #next(server, skip = null, theme = null) {
    const s = this.store.get(server, "subturn", { order: [], pos: 0, reciter: 0, recent: [] });
    let passage;
    const fitting = (THEMED[theme] ?? []).filter((p) => passageId(p) !== skip);
    if (fitting.length) {
      const fresh = fitting.filter((p) => !(s.recent ?? []).includes(passageId(p)));
      const pool = fresh.length ? fresh : fitting;
      passage = pool[Math.floor(Math.random() * pool.length)];
    } else {
      if (!s.order?.length || s.pos >= s.order.length) Object.assign(s, { order: shuffled(PASSAGES.length), pos: 0 });
      passage = PASSAGES[s.order[s.pos++] % PASSAGES.length];
      if (skip && passageId(passage) === skip) passage = PASSAGES[s.order[(s.pos++) % s.order.length] % PASSAGES.length];
    }
    s.recent = [...(s.recent ?? []), passageId(passage)].slice(-8);
    const reciters = Object.keys(VIDEO_RECITERS);
    const reciter = reciters[s.reciter++ % reciters.length];
    this.store.set(server, "subturn", s);
    return { passage, reciter };
  }

  async #make(job, skip = null) {
    const dir = join(this.work, `sub-${job.message}`);
    await mkdir(dir, { recursive: true });
    const source = job.source ?? join(dir, `source${(job.name?.match(VIDEO_NAME)?.[0] ?? ".mp4").toLowerCase()}`);
    if (!job.source) {
      const res = await this.fetch(job.url);
      if (!res.ok) throw new Error(`download: HTTP ${res.status}`);
      await writeFile(source, Buffer.from(await res.arrayBuffer()));
      const seconds = await duration(source, this.ffprobe);
      if (!(seconds >= MIN_SECONDS && seconds <= MAX_SECONDS)) throw Object.assign(new Error(`length ${seconds}`), { lengthProblem: true });
      job.source = source;
    }
    // ayahs about what the clip shows (night, sea, sky, green land, mountains, clouds, light)
    if (job.theme === undefined) job.theme = (await sceneOf(source, { ffmpeg: this.ffmpeg, ffprobe: this.ffprobe }))?.theme ?? null;
    let { passage, reciter } = this.#next(job.server, skip, job.theme);
    const [surah, from, to] = passage;
    const out = join(dir, `quran-${Date.now().toString(36)}.mp4`);
    const make = (who) => makeVideo({
      quran: this.quran, surah, from, to, reciter: who, background: source, still: false, lang: job.lang && job.lang !== "ar" ? job.lang : this.videoLang, brand: this.brand,
      work: join(dir, "parts"), out, maxSeconds: 90, ffmpeg: this.ffmpeg, ffprobe: this.ffprobe, log: this.log,
    });
    let made = await make(reciter);
    if (made.to < to && reciter !== "ar.alafasy") {
      reciter = "ar.alafasy";
      made = await make(reciter);
    }
    await rm(join(dir, "parts"), { recursive: true, force: true });

    const cfg = this.config(job.server);
    const lang = this.langOf(job.server);
    const id = job.message;
    const pid = passageId([surah, from, made.to]);
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`sub:ok:${id}`).setLabel(t("vidApprove", lang)).setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(`sub:again:${id}`).setLabel(t("vidOtherAyah", lang)).setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(`sub:no:${id}`).setLabel(t("vidReject", lang)).setStyle(ButtonStyle.Danger),
    );
    const data = await readFile(out);
    const name = `quran-${surah}-${from}.mp4`;
    const sent = await this.client.messages.send(cfg.review, {
      content: `**${t("subReview", lang, { user: `<@${job.user}>`, passage: pid, reciter: VIDEO_RECITERS[reciter] })}**\n\n${made.caption}`,
      files: [{ name, data }],
      components: [row],
    });
    const pending = this.store.get(job.server, "subpending", {});
    pending[id] = { ...job, file: out, surah, from, to: made.to, reciter, caption: made.caption, review: sent?._id ?? null, made: Date.now(), passage: pid };
    this.store.set(job.server, "subpending", pending);
    // the finished video goes back to its sender at once, under their clip
    const own = job.lang ?? lang;
    await this.#reply({ channelId: job.channel, id: job.message, guildId: job.server }, t("subReady", own, { channel: `<#${galleryOf(cfg, own)}>` }), [{ name, data }]);
  }

  /** May this person review? The review role, or Manage Channel */
  mayReview(i, cfg) {
    const roles = i.member?.roles ?? [];
    return (cfg.reviewRole && [...(roles.cache?.keys?.() ?? roles)].includes(cfg.reviewRole)) || this.canManage(i);
  }

  /** sub:ok|again|no:<message id> */
  async onButton(i) {
    const server = i.serverId ?? i.guildId;
    const cfg = this.config(server);
    const lang = this.langOf(server);
    if (!cfg) return i.deferUpdate();
    if (!this.mayReview(i, cfg)) return i.reply({ content: t("vidReviewersOnly", lang), ephemeral: true });
    const [, action, id] = String(i.customId).split(":");
    const pending = this.store.get(server, "subpending", {});
    const entry = pending[id];
    const was = i.message?.content ?? "";
    if (!entry) return i.update({ components: [], content: `${was}\n\n_${t("vidGone", lang)}_` });
    const who = `<@${i.user.id}>`;
    const back = { channelId: entry.channel, id: entry.message, guildId: server };

    if (action === "no") {
      delete pending[id];
      this.store.set(server, "subpending", pending);
      await i.update({ components: [], content: `${was}\n\n**${t("subRejectedBy", lang, { user: who })}**` });
      await this.#reply(back, t("subRejected", entry.lang ?? lang));
      await rm(join(this.work, `sub-${id}`), { recursive: true, force: true });
      return;
    }
    if (action === "again") {
      delete pending[id];
      this.store.set(server, "subpending", pending);
      await i.update({ components: [], content: `${was}\n\n**${t("vidMaking", lang, { user: who })}**` });
      await rm(entry.file, { force: true });
      // the same clip with another passage than the one turned down
      this.#make(entry, entry.passage).catch((error) => this.log.warn?.(`[${server}] submission again: ${error.message}`));
      return;
    }
    if (action === "ok") {
      delete pending[id];
      this.store.set(server, "subpending", pending);
      const own = entry.lang ?? lang;
      const gallery = galleryOf(cfg, own);
      await i.update({ components: [], content: `${was}\n\n**${t("subApprovedBy", lang, { user: who, channel: `<#${gallery}>` })}**` });
      await this.client.messages.send(gallery, {
        content: `${entry.caption.split("\n#")[0].trim()}\n\n${t("subBy", own, { user: `<@${entry.user}>` })}`,
        files: [{ name: `quran-${entry.surah}-${entry.from}.mp4`, data: await readFile(entry.file) }],
      });
      await this.#reply(back, t("subApproved", own, { channel: `<#${gallery}>` }));
      await rm(join(this.work, `sub-${id}`), { recursive: true, force: true });
    }
  }

  /** Waiting videos older than a week go */
  async expire(server) {
    const pending = this.store.get(server, "subpending", {});
    let changed = false;
    for (const [id, e] of Object.entries(pending)) {
      if (Date.now() - e.made > KEEP_DAYS * 86_400_000) {
        delete pending[id];
        changed = true;
        await rm(join(this.work, `sub-${id}`), { recursive: true, force: true });
      }
    }
    if (changed) this.store.set(server, "subpending", pending);
  }
}
