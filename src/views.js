// What the bot shows: embeds and buttons for each feature, built from the data modules.
// State that a button needs is kept in its custom id (e.g. "ayah:go:2:255:t"), so buttons
// keep working after the bot restarts.
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from "@zrzur/sdk/bot";
import { pageImage } from "./quran.js";
import { ADHAN, PRAYERS, PrayerTimes, hijri } from "./prayer.js";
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

/** One dhikr of a chapter with paging */
export function azkarView(chapter, items, k, lang) {
  k = Math.min(Math.max(k, 0), items.length - 1);
  const z = items[k];
  const title = lang === "ar" ? chapter.ar : chapter.en;
  const lines = [z.ar];
  if (lang !== "ar" && z.en) lines.push("", `*${t("englishTranslation", lang)}:* ${z.en}`);
  const embed = new EmbedBuilder()
    .setTitle(clip(title, 250))
    .setDescription(clip(lines.join("\n"), 4000))
    .setColor(COLOR)
    .setFooter({ text: [t("repeat", lang, { n: z.repeat }), `${k + 1}/${items.length}`, t("source", lang)].join(" · ") });
  const buttons = [
    btn(`azkar:prev:${chapter.id}:${k - 1}`, t("prev", lang), ButtonStyle.Secondary, k <= 0),
    btn(`azkar:next:${chapter.id}:${k + 1}`, t("next", lang), ButtonStyle.Primary, k >= items.length - 1),
  ];
  if (z.audio) buttons.push(link(z.audio, t("listenBtn", lang)));
  return { embeds: [embed], components: [row(...buttons)] };
}

/** A single dhikr or dua for an automatic post */
export function dhikrPost(chapter, z, lang, kind = "dhikrTitle") {
  const lines = [z.ar];
  if (lang !== "ar" && z.en) lines.push("", `*${t("englishTranslation", lang)}:* ${z.en}`);
  const embed = new EmbedBuilder()
    .setAuthor({ name: clip(lang === "ar" ? chapter.ar : chapter.en, 250) })
    .setTitle(t(kind, lang))
    .setDescription(clip(lines.join("\n"), 4000))
    .setColor(COLOR)
    .setFooter({ text: [t("repeat", lang, { n: z.repeat }), t("source", lang)].join(" · ") });
  const components = [];
  if (z.audio) components.push(row(link(z.audio, t("listenBtn", lang))));
  return { embeds: [embed], components };
}

/** Morning or evening azkar: the first ones and a button for the rest */
export function morningEveningPost(chapter, items, lang, evening) {
  const embed = new EmbedBuilder()
    .setTitle(t(evening ? "eveningTitle" : "morningTitle", lang))
    .setColor(GOLD)
    .setFooter({ text: t("source", lang) });
  let text = "";
  for (const z of items) {
    const line = `${z.ar}\n*${t("repeat", lang, { n: z.repeat })}*\n\n`;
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

export function duasView(quran, k, lang) {
  const duas = quran.quranicDuas();
  k = Math.min(Math.max(k, 0), duas.length - 1);
  const { surah, ayah } = duas[k];
  const tr = quran.translation(lang, surah, ayah);
  const embed = new EmbedBuilder()
    .setTitle(t("duasTitle", lang))
    .setDescription(clip(`**${quran.text(surah, ayah)}**${tr ? `\n\n${tr.text}` : ""}`, 4000))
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
  };
}

/** An ayah posted on its own, with its image */
export function ayahPost(quran, s, a, lang) {
  const tr = quran.translation(lang, s, a);
  const embed = new EmbedBuilder()
    .setTitle(t("ayahOfTime", lang))
    .setDescription(clip(`**${quran.text(s, a)}**${tr ? `\n\n${tr.text}` : ""}`, 4000))
    .setImage(quran.ayahImage(s, a))
    .setColor(GOLD)
    .setFooter({ text: ref(s, a, lang) });
  return {
    embeds: [embed],
    components: [
      row(
        btn(`ayah:go:${s}:${a}:f:new`, t("tafsirBtn", lang), ButtonStyle.Primary),
        link(quran.ayahAudio(s, a), t("listenBtn", lang)),
      ),
    ],
  };
}

// ---- prayer ------------------------------------------------------------------------------------

export function prayerView(result, lang) {
  const next = PrayerTimes.next(result);
  const embed = new EmbedBuilder()
    .setTitle(clip(t("prayerTitle", lang, { city: [result.city, result.country].filter(Boolean).join(", ") }), 250))
    .addFields(
      ...PRAYERS.map((p) => ({ name: t(p, lang), value: `**${result.timings[p]}**`, inline: true })),
    )
    .setDescription(
      [
        t("nextPrayer", lang, { prayer: t(next.name, lang), h: Math.floor(next.inMinutes / 60), m: next.inMinutes % 60 }),
        hijri(new Date(), lang, result.timezone),
      ].join("\n"),
    )
    .setColor(COLOR)
    .setFooter({ text: clip(t("methodLine", lang, { method: result.method, zone: result.timezone }), 1000) });
  return { embeds: [embed] };
}

export function adhanPost(prayer, city, lang, roleId) {
  const embed = new EmbedBuilder()
    .setTitle(`${t(prayer, lang)} · ${city}`)
    .setDescription(t("adhanNow", lang, { prayer: t(prayer, lang), city }))
    .setColor(GOLD);
  return { content: roleId ? `<@&${roleId}>` : undefined, embeds: [embed] };
}

export { ADHAN };

// ---- names of Allah ------------------------------------------------------------------------------

export const NAMES_PAGE = 11; // 99 = 9 pages of 11

export function namesView(names, page, lang) {
  const pages = Math.ceil(names.length / NAMES_PAGE);
  page = Math.min(Math.max(page, 1), pages);
  const slice = names.slice((page - 1) * NAMES_PAGE, page * NAMES_PAGE);
  const text = slice
    .map((n) => (lang === "ar" ? `**${n.number}.** ${n.name}` : `**${n.number}. ${n.name}** · ${n.transliteration} · *${n.meaning}*`))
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
      { name: t("helpRemember", lang), value: "`/azkar` `/tasbih` `/prayer` `/hijri`" },
      { name: t("helpPlay", lang), value: "`/quiz start` `/quiz stop` `/quiz points` `/quiz top`" },
      { name: t("helpSetup", lang), value: "`/setup azkar` `/setup duas` `/setup ayat` `/setup adhan` `/setup off` `/setup language` `/setup show`" },
    )
    .setFooter({ text: t("helpFooter", lang) });
  return { embeds: [embed] };
}
