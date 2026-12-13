// The live panel: one message in a text channel that shows what the voice room recites now
// (surah, reciter, room, volume, what comes next) with buttons to run it. The bot edits the
// message whenever something changes, and posts it again if someone deleted it.
import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, StringSelectMenuBuilder,
} from "@zrzur/sdk/bot";
import { RECITER_IDS, looseName, radioLabel } from "./reciters.js";
import { SURAHS } from "./surahs.js";
import { reciterName, surahName, t } from "./i18n.js";
import { COLOR, GOLD } from "./views.js";
import { render } from "./cards.js";

const btn = (id, label, style = ButtonStyle.Secondary, disabled = false) =>
  new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style).setDisabled(disabled);
const row = (...items) => new ActionRowBuilder().addComponents(...items);
const idOf = (message) => message?._id ?? message?.id;

/**
 * The panel message for a server's station, in a language. With `withCard` the surah, reciter
 * and ayahs are left to the card (view.card); the text keeps what the card does not show.
 */
export function panelView({ station, quran, lang, everyone, serverId, appUrl, withCard = false }) {
  const s = station?.state ?? {};
  const playing = !!(s.enabled && s.channelId);
  const embed = new EmbedBuilder().setTitle(t("panelTitle", lang)).setColor(playing ? COLOR : GOLD);

  const live = playing && station.live;
  if (!playing) {
    embed.setDescription(t("stopped", lang));
  } else if (live) {
    embed.setDescription(withCard ? t("khutbahSource", lang) : `## ${t("khutbahLive", lang)}\n${t("khutbahSource", lang)}`);
  } else if (withCard) {
    // the card shows what plays
  } else if (s.radio) {
    embed.setDescription(`## ${radioLabel(s.radio, lang)}\n${t("modeRadio", lang)}`);
  } else {
    const surah = quran?.ready ? quran.surah(s.surah) : null;
    const lines = [`${t("panelNow", lang)}`, `## ${surahName(s.surah, lang)}`];
    if (surah) {
      lines.push(t("panelSurahInfo", lang, {
        ayahs: surah.ayahs, place: t(surah.revelationType, lang), juz: quran.info(s.surah, 1).juz, n: s.surah,
      }));
    }
    embed.setDescription(lines.join("\n"));
  }

  let card = null;
  if (playing && live) {
    card = { kind: "now", lang, heading: t("panelNow", lang), name: t("jumuahTitle", lang), lines: [t("khutbahLive", lang)] };
  } else if (playing && s.radio) {
    card = { kind: "now", lang, heading: t("panelNow", lang), name: radioLabel(s.radio, lang), lines: [t("modeRadio", lang)] };
  } else if (playing) {
    const surah = quran?.ready ? quran.surah(s.surah) : null;
    card = {
      kind: "now",
      lang,
      heading: t("panelNow", lang),
      name: lang === "ar" ? `سورة ${surahName(s.surah, "ar")}` : surahName(s.surah, lang),
      lines: [
        reciterName(station.currentReciter, lang),
        surah ? t("panelSurahInfo", lang, { ayahs: surah.ayahs, place: t(surah.revelationType, lang), juz: quran.info(s.surah, 1).juz, n: s.surah }) : "",
      ],
      progress: s.surah / 114,
    };
  }

  const fields = [];
  if (playing && !s.radio && !live) {
    if (!withCard) fields.push({ name: t("panelReciter", lang), value: reciterName(station.currentReciter, lang), inline: true });
    const next = s.surah >= 114 ? (s.loop ? 1 : null) : s.surah + 1;
    if (next) fields.push({ name: t("panelUpNext", lang), value: surahName(next, lang), inline: true });
  }
  if (s.channelId) fields.push({ name: t("panelRoom", lang), value: `<#${s.channelId}>`, inline: true });
  fields.push({ name: t("panelVolume", lang), value: `${s.volume ?? 80}%`, inline: true });
  fields.push({
    name: t("panelMode", lang),
    value: t(s.radio ? "modeRadio" : s.loop === false ? "modeOnce" : "modeKhatma", lang),
    inline: true,
  });
  embed.addFields(...fields);
  embed.setFooter({ text: `${t(everyone ? "panelEveryone" : "panelModsOnly", lang)} · ${t("panelFooter", lang)}` });

  const reciters = [...RECITER_IDS, "rotate"];
  const current = s.reciter ?? "alafasy";
  if (!reciters.includes(current)) reciters.unshift(current);
  const select = new StringSelectMenuBuilder()
    .setCustomId("panel:reciter")
    .setPlaceholder(t("pickReciter", lang))
    .addOptions(reciters.slice(0, 25).map((id) => ({
      label: reciterName(id, lang).slice(0, 100), value: id, default: id === current && !s.radio,
    })));

  const page = quran?.ready ? quran.pageOfSurah(s.surah ?? 1) : 1;
  const third = [
    btn("panel:surah", t("btnChooseSurah", lang), ButtonStyle.Primary),
    btn(`mushaf:open:${page}`, t("btnReadSurah", lang)),
  ];
  if (s.channelId && serverId && appUrl) {
    third.push(new ButtonBuilder().setURL(`${appUrl}/server/${serverId}/channel/${s.channelId}`).setLabel(t("btnJoin", lang)).setStyle(ButtonStyle.Link));
  }

  return {
    card,
    embeds: [embed],
    components: [
      row(
        btn("panel:prev", t("prev", lang)),
        btn("panel:toggle", t(playing ? "btnStop" : "btnStart", lang), playing ? ButtonStyle.Danger : ButtonStyle.Success, !s.channelId),
        btn("panel:next", t("next", lang)),
        btn("panel:down", t("btnQuieter", lang), ButtonStyle.Secondary, (s.volume ?? 80) <= 0),
        btn("panel:up", t("btnLouder", lang), ButtonStyle.Secondary, (s.volume ?? 80) >= 100),
      ),
      row(select),
      row(...third),
    ],
  };
}

/** Other common names and spellings of surahs */
const ALIASES = {
  "ياسين": 36, "طاها": 20, "تبارك": 67, "عم": 78, "الحمد": 1, "ام الكتاب": 1, "بني اسرائيل": 17,
  "الاسراء": 17, "المؤمن": 40, "فصلت": 41, "حم السجدة": 41, "الدهر": 76, "قل هو الله احد": 112,
  "المعوذتين": 113, "التوبه": 9, "براءة": 9, "yaseen": 36, "taha": 20, "tabarak": 67, "amma": 78,
};

/** "36", "Ya-Sin", "يس", "ياسين" → 36 */
export function findSurah(text) {
  const value = String(text).trim().replace(/[٠-٩]/g, (c) => String("٠١٢٣٤٥٦٧٨٩".indexOf(c)));
  if (/^\d{1,3}$/.test(value)) {
    const n = Number(value);
    return n >= 1 && n <= 114 ? n : null;
  }
  // Hood and Hud, Yaseen and Yasin: vowels spelled either way
  const loose = (x) => looseName(x).replace(/o/g, "u").replace(/e/g, "i");
  const q = loose(value.replace(/^(سورة|surah|sura|sure|sourate)\s+/i, ""));
  const alias = Object.entries(ALIASES).find(([name]) => loose(name) === q);
  if (alias) return alias[1];
  if (!q) return null;
  const names = SURAHS.map(([ar, latin], k) => [k + 1, loose(ar), loose(latin)]);
  const article = loose("ال");
  const exact = names.find(([, ar, latin]) => ar === q || latin === q || ar === article + q);
  if (exact) return exact[0];
  if (q.length < 3) return null; // too short to guess from the start of a name
  const part = names.find(([, ar, latin]) => ar.startsWith(q) || latin.startsWith(q));
  return part ? part[0] : null;
}

export class Panels {
  /**
   * @param stationFor (serverId, create) => Station
   * @param langOf     (serverId) => language of the server's posts
   */
  constructor({ client, store, quran, stationFor, langOf, appUrl, upload = null, log = console }) {
    Object.assign(this, { client, store, quran, stationFor, langOf, appUrl, upload, log });
    this.cards = new Map(); // serverId → { key, png }: the card drawn last, drawn again only on change
    this.timers = new Map();
    this.busy = new Map(); // serverId → promise of the edit running now
  }

  config(serverId) {
    return this.store.get(serverId, "panel");
  }

  view(serverId, withCard = false) {
    const cfg = this.config(serverId) ?? {};
    return panelView({
      station: this.stationFor(serverId, false), quran: this.quran, lang: this.langOf(serverId),
      everyone: !!cfg.everyone, serverId, appUrl: this.appUrl, withCard,
    });
  }

  /** The view with its "now reciting" card uploaded and shown in the embed (all text if that fails) */
  async message(serverId) {
    const plain = () => {
      const view = this.view(serverId);
      delete view.card;
      return view;
    };
    if (!this.upload) return plain();
    const view = this.view(serverId, true);
    const card = view.card;
    delete view.card;
    if (!card) return plain();
    try {
      // an uploaded file is attached once: upload for every edit, draw only when it changed
      const key = JSON.stringify(card);
      let cached = this.cards.get(serverId);
      if (cached?.key !== key) {
        cached = { key, png: render(card) };
        this.cards.set(serverId, cached);
      }
      view.embeds[0].media(await this.upload(cached.png));
      return view;
    } catch (error) {
      this.log.warn(`[${serverId}] panel card: ${error.message}`);
      return plain();
    }
  }

  /** Post the panel in a channel (the old one, if any, is left alone) and pin it */
  async post(serverId, channelId, everyone = false) {
    // the view reads `everyone` from the settings; the old message stays known until the new one is out
    const before = this.config(serverId);
    this.store.set(serverId, "panel", { ...before, channel: channelId, everyone });
    let message;
    try {
      message = await this.client.send(channelId, await this.message(serverId));
    } catch (error) {
      if (before) this.store.set(serverId, "panel", before);
      throw error;
    }
    this.store.set(serverId, "panel", { channel: channelId, message: idOf(message), everyone });
    try {
      await this.client.messages.pin(channelId, idOf(message));
    } catch (error) {
      this.log.warn(`[${serverId}] could not pin the panel: ${error.message}`);
    }
    return message;
  }

  /** Update soon: several changes in a row make one edit */
  schedule(serverId, delay = 2500) {
    if (!this.config(serverId)?.channel) return;
    clearTimeout(this.timers.get(serverId));
    this.timers.set(serverId, setTimeout(() => void this.refresh(serverId), delay));
  }

  async refresh(serverId) {
    clearTimeout(this.timers.get(serverId)); // this edit covers a scheduled one
    const previous = this.busy.get(serverId) ?? Promise.resolve();
    const run = previous.then(() => this.#refresh(serverId)).catch((error) => {
      this.log.warn(`[${serverId}] panel: ${error.message}`);
    });
    this.busy.set(serverId, run);
    return run;
  }

  async #refresh(serverId) {
    const cfg = this.config(serverId);
    if (!cfg?.channel) return;
    if (cfg.message) {
      try {
        await this.client.editMessage(cfg.channel, cfg.message, await this.message(serverId));
        return;
      } catch (error) {
        // deleted, or the channel is gone: post a new one below
        this.log.warn(`[${serverId}] panel edit failed (${error.message}); posting it again`);
      }
    }
    await this.post(serverId, cfg.channel, cfg.everyone);
  }

  refreshAll() {
    for (const { server } of this.store.all("panel")) this.schedule(server, 1000);
  }
}
