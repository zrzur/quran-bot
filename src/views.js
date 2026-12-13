// What the bot shows: embeds and buttons for each feature, built from the data modules.
// State that a button needs is kept in its custom id (e.g. "ayah:go:2:255:t"), so buttons
// keep working after the bot restarts.
import { azkarTitle } from "./azkar-titles.js";
import { nameMeaning } from "./names-meanings.js";
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from "@zrzur/sdk/bot";
import { pageImage } from "./quran.js";
import { methodName, ADHAN, PRAYERS, PrayerTimes, hijri } from "./prayer.js";
import { surahName, t } from "./i18n.js";

export const COLOR = "#2E7D5B";
export const GOLD = "#B8893B";

const btn = (id, label, style = ButtonStyle.Secondary, disabled = false) =>
  new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style).setDisabled(disabled);
const link = (url, label) => new ButtonBuilder().setURL(url).setLabel(label).setStyle(ButtonStyle.Link);
const row = (...buttons) => new ActionRowBuilder().addComponents(...buttons);
const clip = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

/** "Al-Baqarah 2:255" style reference */
export const ref = (s, a, lang) => `${surahName(s, lang)} ${s}:${a}`;

// ---- ayah ---------------------------------------------------------------------------------

/** One ayah; view "t" = text and translation, "f" = with the tafsir */
export function ayahView(quran, s, a, lang, view = "t") {
  const info = quran.info(s, a);
  const lines = [`**${quran.text(s, a)}** ﴿${a}﴾`];
  const tr = quran.translation(lang, s, a);
  if (tr) lines.push("", tr.text);
  if (view === "f") lines.push("", `**${t("tafsirTitle", lang)}**`, quran.tafsir(s, a));
  const footer = [t("place", lang, { juz: info.juz, page: info.page })];
  if (info.sajda) footer.push(t("sajda", lang));
  if (tr) footer.push(t("translation", lang, { name: tr.name }));
  const embed = new EmbedBuilder()
    .setTitle(t("ayahTitle", lang, { surah: surahName(s, lang), ayah: a }))
    .setDescription(clip(lines.join("\n"), 4000))
    .setColor(COLOR)
    .setFooter({ text: footer.join(" · ") });

  const prev = quran.step(s, a, -1);
  const next = quran.step(s, a, 1);
  const other = view === "f" ? "t" : "f";
  const components = [
    row(
      prev ? btn(`ayah:go:${prev.surah}:${prev.ayah}:${view}`, t("prev", lang)) : btn("ayah:none:prev", t("prev", lang), ButtonStyle.Secondary, true),
      btn(`ayah:go:${s}:${a}:${other}`, t("tafsirBtn", lang), view === "f" ? ButtonStyle.Success : ButtonStyle.Primary),
      next ? btn(`ayah:go:${next.surah}:${next.ayah}:${view}`, t("next", lang)) : btn("ayah:none:next", t("next", lang), ButtonStyle.Secondary, true),
    ),
    row(
      link(quran.ayahAudio(s, a), t("listenBtn", lang)),
      btn(`mushaf:open:${info.page}`, t("pageBtn", lang)),
    ),
  ];
  return { embeds: [embed], components };
}

/** The tafsir alone (for /tafsir) */
export function tafsirView(quran, s, a, lang) {
  return ayahView(quran, s, a, lang, "f");
}

// ---- search ---------------------------------------------------------------------------------

const searches = new Map(); // key → { q, lang, results, total }
let searchKey = 0;
export const SEARCH_PAGE = 5;

export function remember(q, lang, found) {
  const key = (++searchKey).toString(36);
  searches.set(key, { q, lang, ...found });
  if (searches.size > 500) searches.delete(searches.keys().next().value);
  return key;
}
export const recalled = (key) => searches.get(key);

export function searchView(quran, key, page, lang) {
  const s = searches.get(key);
  if (!s || !s.total) {
    return { embeds: [new EmbedBuilder().setDescription(t("searchNone", lang, { q: s?.q ?? "" })).setColor(COLOR)], components: [] };
  }
  const pages = Math.ceil(s.results.length / SEARCH_PAGE);
  page = Math.min(Math.max(page, 1), pages);
  const slice = s.results.slice((page - 1) * SEARCH_PAGE, page * SEARCH_PAGE);
  const fields = slice.map(({ surah, ayah }) => {
    const tr = quran.translation(lang, surah, ayah);
    const value = clip(quran.text(surah, ayah) + (tr ? `\n${tr.text}` : ""), 1000);
    return { name: ref(surah, ayah, lang), value };
  });
  const footer = [t("page", lang, { n: page, total: pages })];
  if (s.total > s.results.length) footer.push(t("searchMore", lang, { n: s.results.length }));
  const embed = new EmbedBuilder()
    .setTitle(clip(t("searchTitle", lang, { total: s.total, q: s.q }), 250))
    .addFields(...fields)
    .setColor(COLOR)
    .setFooter({ text: footer.join(" · ") });
  const open = slice.map(({ surah, ayah }) => btn(`ayah:go:${surah}:${ayah}:t:new`, `${surah}:${ayah}`));
  const components = [
    row(
      btn(`search:${key}:${page - 1}:p`, t("prev", lang), ButtonStyle.Secondary, page <= 1),
      btn(`search:${key}:${page + 1}:n`, t("next", lang), ButtonStyle.Secondary, page >= pages),
    ),
  ];
  if (open.length) components.push(row(...open));
  return { embeds: [embed], components };
}

// ---- mushaf ----------------------------------------------------------------------------------

export function mushafView(quran, page, lang) {
  page = Math.min(604, Math.max(1, page));
  const list = quran.surahsOnPage(page).map((s) => surahName(s, lang)).join("، ");
  const info = quran.info(quran.pageStart[page - 1].surah, quran.pageStart[page - 1].ayah);
  const embed = new EmbedBuilder()
    .setTitle(t("mushafTitle", lang, { page }))
    .setDescription(`${t("onPage", lang, { list })}\n${t("place", lang, { juz: info.juz, page })}`)
    .setImage(pageImage(page))
    .setColor(GOLD);
  const components = [
    row(
      btn(`mushaf:first:1`, t("first", lang), ButtonStyle.Secondary, page <= 1),
      btn(`mushaf:prev:${page - 1}`, t("prev", lang), ButtonStyle.Primary, page <= 1),
      btn(`mushaf:next:${page + 1}`, t("next", lang), ButtonStyle.Primary, page >= 604),
      btn(`mushaf:last:604`, t("last", lang), ButtonStyle.Secondary, page >= 604),
    ),
    row(
      btn(`mushaf:goto:${page}`, t("gotoBtn", lang)),
      btn(`ayah:go:${quran.pageStart[page - 1].surah}:${quran.pageStart[page - 1].ayah}:t:new`, t("tafsirBtn", lang)),
    ),
  ];
  return { embeds: [embed], components };
}

// ---- azkar -----------------------------------------------------------------------------------

/**
 * What an image post of a dhikr shows: the Arabic, its meaning in English (the only translation
 * hisnmuslim.com has), how often it is said, and the chapter at the foot
 */
const dhikrCard = (chapter, z, lang, foot = azkarTitle(chapter, lang)) => ({
  lang,
  main: z.ar,
  sub: lang === "en" ? z.en ?? null : null,
  badge: z.repeat > 1 ? `×${z.repeat}` : null,
  foot,
});

/** One dhikr of a chapter with paging */

/** With `card`, the Arabic text goes on an image (the caller uploads view.card) */
export function azkarView(chapter, items, k, lang, card = false) {
  k = Math.min(Math.max(k, 0), items.length - 1);
  const z = items[k];
  const title = azkarTitle(chapter, lang);
  const lines = card ? [] : [z.ar];
  // the meaning in English only for English: hisnmuslim.com has no other translation
  if (lang === "en" && z.en) lines.push(...(lines.length ? [""] : []), z.en);
  const embed = new EmbedBuilder().setTitle(clip(title, 250));
  if (lines.length) embed.setDescription(clip(lines.join("\n"), 4000));
  embed
    .setColor(COLOR)
    .setFooter({ text: [(z.repeat > 1 ? t("repeat", lang, { n: z.repeat }) : t("repeatOnce", lang)), `${k + 1}/${items.length}`, t("source", lang)].join(" · ") });
  const buttons = [
    btn(`azkar:prev:${chapter.id}:${k - 1}`, t("prev", lang), ButtonStyle.Secondary, k <= 0),
    btn(`azkar:next:${chapter.id}:${k + 1}`, t("next", lang), ButtonStyle.Primary, k >= items.length - 1),
  ];
  if (z.audio) buttons.push(link(z.audio, t("listenBtn", lang)));
  return { embeds: [embed], components: [row(...buttons)], card: card ? dhikrCard(chapter, z, lang) : null };
}

/** A single dhikr or dua for an automatic post */
export function dhikrPost(chapter, z, lang, kind = "dhikrTitle", card = false) {
  const lines = card ? [] : [z.ar];
  // on an image post the meaning is in the picture
  if (lang === "en" && z.en && !card) lines.push(...(lines.length ? [""] : []), z.en);
  const embed = new EmbedBuilder()
    .setAuthor({ name: clip(azkarTitle(chapter, lang), 250) })
    .setTitle(t(kind, lang));
  if (lines.length) embed.setDescription(clip(lines.join("\n"), 4000));
  embed
    .setColor(COLOR)
    .setFooter({ text: [(z.repeat > 1 ? t("repeat", lang, { n: z.repeat }) : t("repeatOnce", lang)), t("source", lang)].join(" · ") });
  const components = [];
  if (z.audio) components.push(row(link(z.audio, t("listenBtn", lang))));
  return { embeds: [embed], components, card: card ? dhikrCard(chapter, z, lang) : null };
}

/** Morning or evening azkar: the first ones and a button for the rest */
export function morningEveningPost(chapter, items, lang, evening, card = false) {
  const title = evening ? "eveningTitle" : "morningTitle";
  const embed = new EmbedBuilder()
    .setTitle(t(title, lang))
    .setColor(COLOR)
    .setFooter({ text: t("source", lang) });
  const readAll = row(btn(`azkar:open:${chapter.id}:0`, t("readAll", lang), ButtonStyle.Primary));
  if (card && items.length) {
    // the first dhikr on the card, the button opens all of them
    const z = items[0];
    return {
      embeds: [embed.setDescription(t("morningEveningMore", lang, { n: items.length }))],
      components: [readAll],
      card: dhikrCard(chapter, z, lang, t(title, lang)),
    };
  }
  let text = "";
  for (const z of items) {
    const line = `${z.ar}\n*${(z.repeat > 1 ? t("repeat", lang, { n: z.repeat }) : t("repeatOnce", lang))}*\n\n`;
    if (text.length + line.length > 3500) break;
    text += line;
  }
  embed.setDescription(text.trim());
  return {
    embeds: [embed],
    components: [row(btn(`azkar:open:${chapter.id}:0`, t("readAll", lang), ButtonStyle.Primary))],
  };
}

// ---- duas from the Quran ------------------------------------------------------------------------

export function duasView(quran, k, lang, card = false) {
  const duas = quran.quranicDuas();
  k = Math.min(Math.max(k, 0), duas.length - 1);
  const { surah, ayah } = duas[k];
  // the meaning in the server's language; none for Arabic, where the ayah is its own text
  const tr = lang === "ar" ? null : quran.translation(lang, surah, ayah);
  const text = [card ? null : `**${quran.text(surah, ayah)}**`, tr?.text].filter(Boolean).join("\n\n");
  const embed = new EmbedBuilder().setTitle(t("duasTitle", lang));
  if (text) embed.setDescription(clip(text, 4000));
  embed
    .setColor(COLOR)
    .setFooter({ text: `${ref(surah, ayah, lang)} · ${k + 1}/${duas.length}` });
  return {
    embeds: [embed],
    components: [
      row(
        btn(`duas:prev:${k - 1}`, t("prev", lang), ButtonStyle.Secondary, k <= 0),
        btn(`duas:next:${k + 1}`, t("next", lang), ButtonStyle.Primary, k >= duas.length - 1),
        link(quran.ayahAudio(surah, ayah), t("listenBtn", lang)),
      ),
    ],
    card: card ? { ...ayahCard(quran, surah, ayah, lang), foot: t("duasTitle", lang) } : null,
  };
}

/** An ayah posted on its own: on a card, or as text with the ayah's image */
export function ayahPost(quran, s, a, lang, card = false, title = "ayahOfTime") {
  // the meaning in the server's language; Arabic servers read the ayah itself
  const tr = lang === "ar" ? null : quran.translation(lang, s, a);
  const embed = new EmbedBuilder().setTitle(t(title, lang));
  // on an image post the ayah and its meaning are in the picture
  if (!card) embed.setDescription(clip(`**${quran.text(s, a)}**${tr ? `\n\n${tr.text}` : ""}`, 4000));
  if (!card) embed.setImage(quran.ayahImage(s, a));
  embed.setColor(COLOR).setFooter({ text: ref(s, a, lang) });
  return {
    embeds: [embed],
    components: [
      row(
        btn(`ayah:go:${s}:${a}:f:new`, t("tafsirBtn", lang), ButtonStyle.Primary),
        link(quran.ayahAudio(s, a), t("listenBtn", lang)),
      ),
    ],
    card: card ? ayahCard(quran, s, a, lang) : null,
  };
}

/** Arabic-Indic digits, as the mushaf writes ayah numbers */
export const arabicDigits = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);

/**
 * An ayah on an image: the Uthmani text with its number, the meaning in the server's language,
 * the reference, and the surah at the foot
 */
export function ayahCard(quran, s, a, lang) {
  return {
    lang,
    main: `${quran.text(s, a)} ﴿${arabicDigits(a)}﴾`,
    quran: true,
    sub: lang === "ar" ? null : quran.translation(lang, s, a)?.text ?? null,
    ref: lang === "ar" ? `${surahName(s, "ar")} ${arabicDigits(a)}` : ref(s, a, lang),
    foot: lang === "ar" ? `سورة ${surahName(s, "ar")}` : surahName(s, lang),
  };
}

// ---- prayer ------------------------------------------------------------------------------------

export function prayerView(result, lang, card = false) {
  const next = PrayerTimes.next(result);
  const place = [result.city, result.country].filter(Boolean).join(", ");
  const nextLine = next.inMinutes >= 60
    ? t("nextPrayer", lang, { prayer: t(next.name, lang), h: Math.floor(next.inMinutes / 60), m: next.inMinutes % 60 })
    : t("nextPrayerSoon", lang, { prayer: t(next.name, lang), m: next.inMinutes });
  const day = hijri(new Date(), lang, result.timezone);
  const embed = new EmbedBuilder().setTitle(clip(t("prayerTitle", lang, { city: place }), 250));
  if (!card) {
    embed
      .addFields(...PRAYERS.map((p) => ({ name: t(p, lang), value: `**${result.timings[p]}**`, inline: true })))
      .setDescription([nextLine, day].join("\n"));
  }
  embed
    .setColor(COLOR)
    .setFooter({ text: clip(t("methodLine", lang, { method: methodName(result.methodId, lang) ?? result.method, zone: result.timezone }), 1000) });
  return {
    embeds: [embed],
    card: card
      ? {
          kind: "prayer",
          lang,
          title: result.city,
          subtitle: day,
          rows: PRAYERS.map((p) => ({ label: t(p, lang), time: result.timings[p], next: p === next.name })),
          nextLine,
        }
      : null,
  };
}

export function adhanPost(prayer, city, lang, roleId, time = null, card = false) {
  const embed = new EmbedBuilder().setTitle(`${t(prayer, lang)} · ${city}`);
  if (!card) embed.setDescription(t("adhanNow", lang, { prayer: t(prayer, lang), city }));
  embed.setColor(COLOR);
  return {
    content: roleId ? `<@&${roleId}>` : undefined,
    embeds: [embed],
    card: card ? { kind: "adhan", lang, kicker: t("adhanKicker", lang), prayer: t(prayer, lang), prayerKey: prayer, time: time ?? "", place: city } : null,
  };
}

export { ADHAN };

// ---- Friday ----------------------------------------------------------------------------------------

/** Al-Kahf starts here; the button opens its first mushaf page */
const KAHF = 18;
/** "Our Lord, grant us mercy from Yourself": the dua of the youths of the cave */
const KAHF_AYAH = 10;
/** The hour of answered prayer on Friday (Sahih Muslim 852) */
const HOUR_HADITH = "إِنَّ فِي الْجُمُعَةِ لَسَاعَةً لَا يُوَافِقُهَا مُسْلِمٌ يَسْأَلُ اللَّهَ فِيهَا خَيْرًا إِلَّا أَعْطَاهُ إِيَّاهُ";
const SUNAN = ["jumuah1", "jumuah2", "jumuah3", "jumuah4", "jumuah5"];

/**
 * A Friday message.
 * @param kind   "sunan" (the sunnahs), "kahf" (morning reminder) or "hour" (before Maghrib)
 * @param ctx    { kahfAudio, time, city }: the Al-Kahf recording, and the Friday prayer's time
 */
export function jumuahView(quran, kind, lang, ctx = {}, card = false) {
  const kahfButtons = row(
    btn(`mushaf:open:${quran.info(KAHF, 1).page}`, t("readKahf", lang), ButtonStyle.Primary),
    ...(ctx.kahfAudio ? [link(ctx.kahfAudio, t("listenBtn", lang))] : []),
  );
  const embed = new EmbedBuilder().setColor(COLOR);
  if (kind === "kahf") {
    embed.setTitle(t("kahfTitle", lang)).setDescription(t("kahfText", lang));
    if (!card) embed.addFields({ name: ref(KAHF, KAHF_AYAH, lang), value: quran.text(KAHF, KAHF_AYAH) });
    return { embeds: [embed], components: [kahfButtons], card: card ? ayahCard(quran, KAHF, KAHF_AYAH, lang) : null };
  }
  if (kind === "hour") {
    embed.setTitle(t("hourTitle", lang)).setDescription(card ? t("hourText", lang) : `${t("hourText", lang)}\n\n${HOUR_HADITH}`);
    return {
      embeds: [embed],
      components: [],
      card: card ? { lang, main: HOUR_HADITH, sub: lang === "ar" ? null : t("hourText", lang), ref: "رواه مسلم", foot: t("hourTitle", lang) } : null,
    };
  }
  embed.setTitle(t("jumuahTitle", lang));
  const soon = ctx.time ? t("jumuahSoon", lang, { time: ctx.time, city: ctx.city ?? "" }) : null;
  if (card) {
    if (soon) embed.setDescription(soon);
  } else {
    embed.setDescription(
      [soon, `**${t("jumuahSub", lang)}**`, ...SUNAN.map((k) => `• ${t(k, lang)}`), "", `*${t("jumuahClosing", lang)}*`].filter((x) => x !== null).join("\n"),
    );
  }
  return {
    embeds: [embed],
    components: [kahfButtons],
    card: card
      ? { kind: "list", lang, title: t("jumuahTitle", lang), subtitle: t("jumuahSub", lang), items: SUNAN.map((k) => t(k, lang)), closing: t("jumuahClosing", lang) }
      : null,
  };
}

// ---- names of Allah ------------------------------------------------------------------------------

export const NAMES_PAGE = 11; // 99 = 9 pages of 11

export function namesView(names, page, lang) {
  const pages = Math.ceil(names.length / NAMES_PAGE);
  page = Math.min(Math.max(page, 1), pages);
  const slice = names.slice((page - 1) * NAMES_PAGE, page * NAMES_PAGE);
  const text = slice
    .map((n) => {
      if (lang === "ar") return `**${n.number}.** ${n.name}`;
      // the Latin spelling helps readers of Latin script; Russian and Chinese get the meaning only
      const latin = ["en", "de", "fr", "es"].includes(lang);
      // the reader's script first, so the line runs in their direction; the Arabic name last
      return `**${n.number}.** ${latin ? `${n.transliteration} · ` : ""}*${nameMeaning(n.number, lang) ?? n.meaning}* · ${n.name}`;
    })
    .join("\n");
  const embed = new EmbedBuilder()
    .setTitle(t("namesTitle", lang))
    .setDescription(text)
    .setColor(GOLD)
    .setFooter({ text: t("page", lang, { n: page, total: pages }) });
  return {
    embeds: [embed],
    components: [
      row(
        btn(`names:prev:${page - 1}`, t("prev", lang), ButtonStyle.Secondary, page <= 1),
        btn(`names:next:${page + 1}`, t("next", lang), ButtonStyle.Primary, page >= pages),
      ),
    ],
  };
}

// ---- tasbih -------------------------------------------------------------------------------------

export const TASBIH = [
  "سُبْحَانَ اللَّهِ",
  "الْحَمْدُ لِلَّهِ",
  "اللَّهُ أَكْبَرُ",
  "لَا إِلَٰهَ إِلَّا اللَّهُ",
  "أَسْتَغْفِرُ اللَّهَ",
  "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ",
  "لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ",
  "اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ",
];

export function tasbihView(d, n, goal, lang) {
  const done = n >= goal;
  const embed = new EmbedBuilder()
    .setTitle(t("tasbihTitle", lang))
    .setDescription(t("tasbihCount", lang, { dhikr: `**${TASBIH[d]}**`, n, goal }) + (done ? `\n\n${t("tasbihDone", lang)}` : ""))
    .setColor(done ? GOLD : COLOR);
  return {
    embeds: [embed],
    components: [
      row(
        btn(`tasbih:add:${d}:${n + 1}:${goal}`, `+1  (${n})`, ButtonStyle.Success),
        btn(`tasbih:reset:${d}:0:${goal}`, t("reset", lang)),
      ),
    ],
  };
}

// ---- help ---------------------------------------------------------------------------------------

export function helpView(lang) {
  const embed = new EmbedBuilder()
    .setTitle(t("helpTitle", lang))
    .setColor(COLOR)
    .addFields(
      { name: t("helpVoice", lang), value: "`/quran start` `/quran stop` `/quran surah` `/quran reciter` `/quran radio` `/quran next` `/quran previous` `/quran volume` `/quran now` `/quran 247`" },
      { name: t("helpRead", lang), value: "`/ayah show` `/ayah random` `/tafsir` `/search` `/mushaf` `/duas` `/names`" },
      { name: t("helpRemember", lang), value: "`/azkar` `/tasbih` `/prayer` `/hijri` `/jumuah show`" },
      { name: t("helpPlay", lang), value: "`/quiz start` `/quiz stop` `/quiz points` `/quiz top`" },
      { name: t("helpSetup", lang), value: "`/setup azkar` `/setup duas` `/setup ayat` `/setup adhan` `/jumuah setup` `/setup off` `/setup language` `/setup show`" },
    )
    .setFooter({ text: t("helpFooter", lang) });
  return { embeds: [embed] };
}
