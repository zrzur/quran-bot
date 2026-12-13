// Quran quiz: questions made from the Quran data, answered with buttons. The first right
// answer wins a point; a wrong answer ends that member's turn for the question.
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from "@zrzur/sdk/bot";
import { surahName, t } from "./i18n.js";
import { COLOR, GOLD } from "./views.js";

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
/** `n` distinct values from make(), always including `right` */
function options(right, make, n = 4) {
  const set = new Set([right]);
  for (let tries = 0; set.size < n && tries < 200; tries++) set.add(make());
  return shuffle([...set]);
}
const nearby = (value, spread, min, max) =>
  Math.min(max, Math.max(min, value + Math.round((Math.random() * 2 - 1) * spread)));

/** One question: { kind, prompt, quote?, choices: [label], answer: index } in a language */
export function makeQuestion(quran, lang, kind = pick(["surah", "surah", "complete", "count", "place", "order"])) {
  const s = 1 + Math.floor(Math.random() * 114);
  const surah = quran.surah(s);
  const name = surahName(s, lang);
  switch (kind) {
    case "surah": {
      // an ayah long enough to recognise
      let at;
      for (let i = 0; i < 50; i++) {
        at = quran.random();
        const len = quran.plain(at.surah, at.ayah).length;
        if (len > 40 && len < 400) break;
      }
      const choices = options(at.surah, () => nearby(at.surah, 20, 1, 114));
      return {
        kind, prompt: t("qWhichSurah", lang), quote: quran.text(at.surah, at.ayah),
        choices: choices.map((n) => surahName(n, lang)), answer: choices.indexOf(at.surah),
      };
    }
    case "complete": {
      let at; let words;
      for (let i = 0; i < 50; i++) {
        at = quran.random();
        words = quran.text(at.surah, at.ayah).split(" ");
        if (words.length >= 6 && words.length <= 24) break;
      }
      const cut = Math.ceil(words.length / 2);
      const right = words.slice(cut).join(" ");
      const others = () => {
        const o = quran.random();
        const w = quran.text(o.surah, o.ayah).split(" ");
        return w.slice(Math.ceil(w.length / 2)).join(" ");
      };
      const choices = options(right, others).map((c) => (c.length > 75 ? `${c.slice(0, 74)}…` : c));
      const answer = choices.indexOf(right.length > 75 ? `${right.slice(0, 74)}…` : right);
      return { kind, prompt: t("qComplete", lang), quote: `${words.slice(0, cut).join(" ")} …`, choices, answer };
    }
    case "count": {
      const choices = options(surah.ayahs, () => nearby(surah.ayahs, Math.max(4, surah.ayahs / 4), 3, 286));
      return { kind, prompt: t("qHowMany", lang, { surah: name }), choices: choices.map(String), answer: choices.indexOf(surah.ayahs) };
    }
    case "place": {
      const choices = ["Meccan", "Medinan"];
      return { kind, prompt: t("qRevelation", lang, { surah: name }), choices: choices.map((c) => t(c, lang)), answer: choices.indexOf(surah.revelationType) };
    }
    default: {
      const choices = options(s, () => nearby(s, 10, 1, 114));
      return { kind: "order", prompt: t("qOrder", lang, { surah: name }), choices: choices.map(String), answer: choices.indexOf(s) };
    }
  }
}

function questionMessage(q, i, n, seconds, lang, id, closed = null) {
  const embed = new EmbedBuilder()
    .setTitle(t("quizTitle", lang, { i, n }))
    .setDescription([`**${q.prompt}**`, q.quote ? `\n${q.quote}` : "", "", closed ?? t("quizTime", lang, { s: seconds })].join("\n"))
    .setColor(closed ? GOLD : COLOR);
  const buttons = q.choices.map((label, k) =>
    new ButtonBuilder()
      .setCustomId(`quiz:${id}:${k}`)
      .setLabel(label.slice(0, 80))
      .setStyle(closed ? (k === q.answer ? ButtonStyle.Success : ButtonStyle.Secondary) : ButtonStyle.Primary)
      .setDisabled(!!closed),
  );
  const rows = [];
  for (let k = 0; k < buttons.length; k += 2) rows.push(new ActionRowBuilder().addComponents(...buttons.slice(k, k + 2)));
  return { embeds: [embed], components: rows };
}

export class Quizzes {
  constructor({ client, quran, store, log = console }) {
    this.client = client;
    this.quran = quran;
    this.store = store;
    this.log = log;
    this.games = new Map(); // channelId → game
    this.questions = new Map(); // question id → { game, q, answered: Set, done, resolve }
    this.next = 0;
  }

  running(channelId) {
    return this.games.has(channelId);
  }

  /** Runs a whole quiz in a channel; returns when it ends */
  async start({ serverId, channelId, rounds, seconds, lang }) {
    const game = { serverId, channelId, rounds, seconds, lang, scores: new Map(), stopped: false, current: null };
    this.games.set(channelId, game);
    try {
      for (let i = 1; i <= rounds && !game.stopped; i++) {
        await this.#ask(game, i);
        if (!game.stopped && i < rounds) await new Promise((r) => setTimeout(r, 3000));
      }
      await this.#finish(game);
    } finally {
      this.games.delete(channelId);
    }
  }

  stop(channelId) {
    const game = this.games.get(channelId);
    if (!game) return false;
    game.stopped = true;
    game.current?.resolve();
    return true;
  }

  async #ask(game, i) {
    const q = makeQuestion(this.quran, game.lang);
    const id = (++this.next).toString(36);
    const message = await this.client.send(game.channelId, questionMessage(q, i, game.rounds, game.seconds, game.lang, id));
    const messageId = message._id ?? message.id;
    let winner = null;
    await new Promise((resolve) => {
      const entry = { game, q, answered: new Set(), done: false, resolve: () => { entry.done = true; resolve(); } };
      entry.win = (userId) => { winner = userId; entry.resolve(); };
      this.questions.set(id, entry);
      game.current = entry;
      setTimeout(() => entry.resolve(), game.seconds * 1000);
    });
    this.questions.delete(id);
    game.current = null;
    const answer = q.choices[q.answer];
    const closed = winner
      ? t("quizRight", game.lang, { user: `<@${winner}>`, answer })
      : t("quizNobody", game.lang, { answer });
    try {
      await this.client.editMessage(game.channelId, messageId, questionMessage(q, i, game.rounds, game.seconds, game.lang, id, closed));
    } catch (error) {
      this.log.warn?.(`quiz: could not close the question: ${error.message}`);
    }
  }

  /** A button press: returns the text for the member (shown only to them) or null */
  answer(customId, userId, lang) {
    const [, id, k] = customId.split(":");
    const entry = this.questions.get(id);
    if (!entry || entry.done) return t("quizClosed", lang);
    if (entry.answered.has(userId)) return t("quizAnswered", lang);
    entry.answered.add(userId);
    if (Number(k) !== entry.q.answer) return t("quizWrong", lang);
    const { game } = entry;
    game.scores.set(userId, (game.scores.get(userId) ?? 0) + 1);
    this.store.addPoints(game.serverId, userId, 1);
    entry.win(userId);
    return null;
  }

  async #finish(game) {
    const lang = game.lang;
    const scores = [...game.scores.entries()].sort((a, b) => b[1] - a[1]);
    const embed = new EmbedBuilder()
      .setTitle(game.stopped ? t("quizStopped", lang) : t("quizEnd", lang))
      .setColor(GOLD)
      .setDescription(
        scores.length
          ? `**${t("quizWinners", lang)}**\n${scores.map(([u, p], k) => `${k + 1}. <@${u}> · ${p}`).join("\n")}`
          : t("quizNoWinners", lang),
      );
    await this.client.send(game.channelId, { embeds: [embed] }).catch(() => {});
  }
}
