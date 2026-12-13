// Quran bot for Zrzur: Quran recitation around the clock in voice channels, the Quran text with
// translations and tafsir, the Madinah mushaf, azkar, duas, prayer times, adhan notices,
// automatic posts and a quiz with points. Every server sets it up for itself.
//
//   ZRZUR_BOT_TOKEN=... node src/index.js
//
// See README.md for every setting.
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import {
  Client, LabelBuilder, ModalBuilder, Permissions, TextInputStyle, EmbedBuilder,
} from "@zrzur/sdk/bot";
import { dispose } from "@livekit/rtc-node";
import { Store } from "./db.js";
import { Quran } from "./quran.js";
import { Azkar, MORNING_EVENING } from "./azkar.js";
import { PrayerTimes, METHODS, hijri, methodName } from "./prayer.js";
import { loadNames } from "./names.js";
import { Station } from "./station.js";
import { Scheduler, EVERY, FEATURES } from "./scheduler.js";
import { Quizzes } from "./quiz.js";
import { Panels, findSurah } from "./panel.js";
import { render as renderAnyCard } from "./cards.js";
import { BOT, DailyVideos, videoConfig } from "./daily.js";
import { buildHome, chooseLanguage } from "./home.js";
import { Voices, loginHelpers } from "./voices.js";
import { findCities, splitCity } from "./cities.js";
import { Submissions, videosOf } from "./submissions.js";
import { duration } from "./video.js";
import { Footage } from "./footage.js";
import { platforms } from "./social.js";
import { findRadios, findReciters, hasSurah, knownReciter, loadCatalogue, looseName, radio, radioLabel, reciterFor, surahUrl } from "./reciters.js";
import { allSurahNames } from "./surahs.js";
import { CMD, LANGS, interval, localizations, pickLang, reciterName, surahName, t } from "./i18n.js";
import {
  COLOR, TASBIH, ayahView, azkarView, duasView, helpView, jumuahView, mushafView, namesView, prayerView,
  remember, searchView, tafsirView, tasbihView,
} from "./views.js";

const env = process.env;
if (!env.ZRZUR_BOT_TOKEN) {
  console.error("ZRZUR_BOT_TOKEN is not set (see README.md)");
  process.exit(1);
}
const DATA_DIR = env.QURAN_DATA_DIR ?? "./data";
const CACHE_DIR = join(DATA_DIR, "cache");
const STATUS_LANG = pickLang(env.QURAN_STATUS_LANG ?? "ar");
const FFMPEG = env.FFMPEG_PATH ?? "ffmpeg";
/** Web app address, for the panel's "join the room" link */
const APP_URL = (env.QURAN_APP_URL ?? "https://app.zrzur.com").replace(/\/$/, "");
// Permission bits for the rooms /setup create makes
const VIEW = 2 ** 20;
const SEND = 2 ** 22;
const CONNECT = 2 ** 30;
const SPEAK = 2 ** 31;

const log = {
  info: (m) => console.log(new Date().toISOString(), "info ", m),
  warn: (m) => console.warn(new Date().toISOString(), "warn ", m),
  error: (m) => console.error(new Date().toISOString(), "error", m),
};

const store = new Store(join(DATA_DIR, "quran-bot.sqlite"));
const quran = new Quran({ cacheDir: CACHE_DIR, log });
const azkar = new Azkar({ cacheDir: CACHE_DIR, log });
const prayer = new PrayerTimes({ log });
let names = [];

const client = new Client({
  token: env.ZRZUR_BOT_TOKEN,
  apiUrl: env.ZRZUR_API_URL,
  wsUrl: env.ZRZUR_WS_URL,
  onError: (error) => log.error(`handler: ${error?.stack ?? error}`),
});
client.on?.("error", (error) => log.error(`gateway: ${error?.message ?? error}`));

const scheduler = new Scheduler({
  client, store, quran, azkar, prayer, log,
  withCard: (build) => withCard(build),
  stationFor: (serverId) => stationFor(serverId, false),
  kahfAudio: (serverId) => kahfAudio(serverId),
});

/** Al-Kahf by the reciter this server listens to (Mishary Alafasy otherwise) */
function kahfAudio(serverId) {
  const chosen = (serverId && stations.get(serverId)?.state.reciter) || "alafasy";
  const reciter = reciterFor(chosen, 18);
  if (hasSurah(reciter, 18)) return surahUrl(reciter, 18);
  return hasSurah("alafasy", 18) ? surahUrl("alafasy", 18) : null;
}
const quizzes = new Quizzes({ client, quran, store, log });
// The daily Quran videos for the bot's own social accounts (proposal 0039, src/daily.js)
const daily = new DailyVideos({
  client, store, quran, log, ffmpeg: FFMPEG, ffprobe: env.FFPROBE_PATH ?? "ffprobe",
  config: videoConfig(env),
  work: join(DATA_DIR, "videos"),
  footage: new Footage({ dir: join(DATA_DIR, "footage"), assets: fileURLToPath(new URL("../assets/", import.meta.url)), log }),
  // TikTok replaces the refresh token at each use: the latest is kept in the database
  platforms: platforms(env, { tiktok: { tokens: { get: () => store.get(BOT, "tiktok-refresh"), set: (v) => store.set(BOT, "tiktok-refresh", v) } } }),
  uiLang: () => (HOME ? scheduler.lang(HOME) : STATUS_LANG),
  // every videos room: one per language where a server has several
  galleries: () => store.all("home").flatMap(({ value: h }) => (h?.langs
    ? Object.entries(h.langs).filter(([, c]) => c?.videos).map(([lang, c]) => ({ channel: c.videos, lang }))
    : [h?.channels?.videos].filter(Boolean))),
});
// The bot's own Quran server, built by the bot (src/home.js); a person creates it and adds the bot
const HOME = env.QURAN_HOME_SERVER || null;
// its languages: each gets its own rooms, and members pick one with a button
const HOME_LANGS = String(env.QURAN_HOME_LANGS ?? "ar,en").split(",").map((l) => l.trim()).filter((l) => LANGS.includes(l));
// Videos members send in a server's inbox room become Quran videos (src/submissions.js)
const submissions = new Submissions({
  client, store, quran, log, ffmpeg: FFMPEG, ffprobe: env.FFPROBE_PATH ?? "ffprobe",
  work: join(DATA_DIR, "submissions"),
  langOf: (serverId) => scheduler.lang(serverId),
  canManage: (i) => canManage(i),
  brand: videoConfig(env).brand, videoLang: videoConfig(env).lang,
});
client.onMessage((message) => void submissions.onMessage(message).catch((error) => log.warn(`submission: ${error.message}`)));

/**
 * The studio (Maher, 2026-12-14): in the bot's own server the owner drops clips in a private
 * room; each becomes a Quran video as long as the clip and comes back in the review room.
 */
async function onStudio(message) {
  const studio = HOME && store.get(HOME, "home", null)?.shared?.studio;
  if (!studio || message.channelId !== studio || message.author?.bot) return;
  const clips = videosOf(message);
  if (!clips.length) return;
  const lang = scheduler.lang(HOME);
  await client.messages.send(message.channelId, {
    content: t("studioGot", lang, { n: clips.length, channel: daily.config.review ? `<#${daily.config.review}>` : "—" }),
    replyTo: [{ id: message.id, mention: false }],
  }).catch(() => {});
  const dir = join(DATA_DIR, "studio");
  await mkdir(dir, { recursive: true });
  for (const [k, a] of clips.entries()) {
    const file = join(dir, `${message.id}-${k}${(a.name?.match(/\.(mp4|mov|m4v|webm|mkv)$/i)?.[0] ?? ".mp4").toLowerCase()}`);
    try {
      const res = await fetch(a.url);
      if (!res.ok) throw new Error(`download: HTTP ${res.status}`);
      await writeFile(file, Buffer.from(await res.arrayBuffer()));
      const seconds = await duration(file, env.FFPROBE_PATH ?? "ffprobe");
      daily.fromClip({ file, seconds, user: message.author.id });
      log.info(`studio: clip ${message.id}-${k}, ${seconds.toFixed(1)} s`);
    } catch (error) {
      log.warn(`studio: ${error.message}`);
      await rm(file, { force: true });
    }
  }
}
client.onMessage((message) => void onStudio(message).catch((error) => log.warn(`studio: ${error.message}`)));
const panels = new Panels({
  client, store, quran, log, appUrl: APP_URL,
  stationFor: (serverId, create) => stationFor(serverId, create),
  langOf: (serverId) => scheduler.lang(serverId),
  // another language's panel shows the recitation of that language's room
  stationOf: (serverId, lang) => (lang === scheduler.lang(serverId) ? null : voices.roomOf(serverId, lang)?.station ?? null),
});

// Helper bots: voices only. The main bot sends a free one to a Quran room when someone comes in
// (src/voices.js); their tokens are QURAN_HELPER_TOKENS, comma-separated
const HELPER_TOKENS = String(env.QURAN_HELPER_TOKENS ?? "").split(",").map((x) => x.trim()).filter(Boolean);
const voices = new Voices({
  client, store, log, ffmpeg: FFMPEG, appUrl: APP_URL,
  voiceStates: () => client._voiceStates,
  mainId: () => client.user?._id ?? client.user?.id,
  onChange: (server) => panels.schedule(server),
});
client.on?.("voiceStateUpdate", (before, after) => {
  const server = after?.guild?.id ?? before?.guild?.id;
  if (server) voices.onVoice(server, [before?.channelId, after?.channelId]);
});
client.on?.("guildMemberAdd", (member) => member?.guild?.id && voices.forget(member.guild.id));

/** The voice room a person is in now, if any */
function voiceRoomOf(userId) {
  for (const [channelId, users] of client._voiceStates ?? []) if (users.has(userId)) return channelId;
  return null;
}
/**
 * The station a command or a panel button acts on: the room the person listens in, if a helper
 * recites there; else the room of the panel's (or room's) language; else the main bot's
 */
function stationOfInteraction(i) {
  const here = voiceRoomOf(i.user?.id);
  if (here && voices.stationIn(here)) return voices.stationIn(here);
  const lang = store.get(i.serverId, "chanlang", {})?.[i.channelId];
  if (lang && lang !== scheduler.lang(i.serverId)) {
    const own = voices.roomOf(i.serverId, lang)?.station;
    if (own) return own;
  }
  return stationFor(i.serverId);
}

// ---- stations: one per server --------------------------------------------------------------
const stations = new Map();

function stationFor(serverId, create = true) {
  let station = stations.get(serverId);
  if (!station && create) {
    station = new Station({
      serverId,
      state: store.get(serverId, "voice", {}),
      voice: client.voice,
      save: (state) => store.set(serverId, "voice", state),
      ffmpeg: FFMPEG,
      log,
    });
    station.onChange(() => {
      void showStatus();
      panels.schedule(serverId);
    });
    stations.set(serverId, station);
  }
  return station;
}

// ---- status text: the surah now playing when one server listens, else the help hint -----------
let lastStatus = "";
async function showStatus() {
  const playing = [...stations.values()].filter((s) => s.state.enabled && s.state.channelId);
  let text = t("statusIdle", STATUS_LANG);
  if (playing.length > 1) text = t("statusMany", STATUS_LANG, { n: playing.length });
  if (playing.length === 1) {
    const s = playing[0];
    text = s.live
      ? t("khutbahLive", STATUS_LANG)
      : s.state.radio
      ? t("radioSet", STATUS_LANG, { radio: radioLabel(s.state.radio, STATUS_LANG) })
      : t("status", STATUS_LANG, { surah: surahName(s.state.surah, STATUS_LANG), reciter: reciterName(s.currentReciter, STATUS_LANG) });
  }
  if (text === lastStatus || !client.user) return;
  lastStatus = text;
  try {
    await client.user.setPresence({ status: "online", activities: [{ name: text.slice(0, 128) }] });
  } catch (error) {
    lastStatus = "";
    log.warn(`could not set status: ${error.message}`);
  }
}

// ---- command definitions -------------------------------------------------------------------
const d = (key) => ({ description: CMD[key][0], description_localizations: localizations(key) });
const opt = (type, name, key, extra = {}) => ({ type, name, ...d(key), ...extra });
const sub = (name, key, options = []) => ({ type: "SubCommand", name, ...d(key), options });
const privateOpt = opt("Boolean", "private", "private");
const surahOpt = (required = true) => opt("Integer", "surah", "surahOpt", { required, autocomplete: true, min_value: 1, max_value: 114 });
const ayahOpt = () => opt("Integer", "ayah", "ayahNum", { required: true, min_value: 1, max_value: 286 });
const localized = (key) => Object.fromEntries(LANGS.slice(1).map((l) => [l, t(key, l)]));
const everyChoices = EVERY.map((m) => ({
  name: interval(m, "en"),
  name_localizations: Object.fromEntries(LANGS.slice(1).map((l) => [l, interval(m, l)])),
  value: m,
}));
// methods are offered by autocomplete, in the server's language (seven languages of choices would
// pass the 8000 characters a command may have)
const auto = (name, key) =>
  sub(name, key, [
    opt("Channel", "channel", "channelText", { required: true, channel_types: ["Text"] }),
    opt("Integer", "every", "every", { required: true, choices: everyChoices }),
    opt("Role", "role", "role"),
  ]);

const COMMANDS = [
  {
    name: "quran", ...d("quran"),
    options: [
      sub("start", "start", [opt("Channel", "channel", "channelVoice", { channel_types: ["Voice"] })]),
      sub("stop", "stop"),
      sub("surah", "surah", [surahOpt()]),
      sub("reciter", "reciter", [opt("String", "who", "who", { required: true, autocomplete: true })]),
      sub("radio", "radio", [opt("String", "station", "station", { required: true, autocomplete: true })]),
      sub("next", "next"),
      sub("previous", "previous"),
      sub("volume", "volume", [opt("Integer", "percent", "percent", { required: true, min_value: 0, max_value: 100 })]),
      sub("now", "now"),
      sub("247", "247", [opt("Boolean", "on", "onOff", { required: true })]),
    ],
  },
  {
    name: "ayah", ...d("ayah"),
    options: [sub("show", "show", [surahOpt(), ayahOpt(), privateOpt]), sub("random", "random", [privateOpt])],
  },
  { name: "tafsir", ...d("tafsir"), options: [surahOpt(), ayahOpt(), privateOpt] },
  { name: "search", ...d("search"), options: [opt("String", "query", "query", { required: true, min_length: 2, max_length: 100 }), privateOpt] },
  {
    name: "mushaf", ...d("mushaf"),
    options: [opt("Integer", "page", "pageOpt", { min_value: 1, max_value: 604 }), surahOpt(false), privateOpt],
  },
  { name: "azkar", ...d("azkar"), options: [opt("Integer", "chapter", "chapter", { autocomplete: true }), privateOpt] },
  { name: "duas", ...d("duas"), options: [privateOpt] },
  {
    name: "prayer", ...d("prayer"),
    options: [
      opt("String", "city", "city", { required: true, max_length: 100, autocomplete: true }),
      opt("String", "country", "country", { max_length: 80 }),
      opt("Integer", "method", "method", { autocomplete: true }),
      privateOpt,
    ],
  },
  { name: "hijri", ...d("hijri"), options: [privateOpt] },
  { name: "names", ...d("names"), options: [privateOpt] },
  {
    name: "tasbih", ...d("tasbih"),
    options: [opt("Integer", "dhikr", "dhikr", { choices: TASBIH.map((z, k) => ({ name: z, value: k })) })],
  },
  {
    name: "quiz", ...d("quiz"),
    options: [
      sub("start", "quizStart", [
        opt("Integer", "rounds", "rounds", { min_value: 1, max_value: 20 }),
        opt("Integer", "seconds", "seconds", { min_value: 10, max_value: 60 }),
      ]),
      sub("stop", "quizStop"),
      sub("points", "points", [opt("User", "user", "user")]),
      sub("top", "top"),
    ],
  },
  {
    name: "setup", ...d("setup"),
    options: [
      auto("azkar", "setAzkar"),
      auto("duas", "setDuas"),
      auto("ayat", "setAyat"),
      sub("adhan", "setAdhan", [
        opt("Channel", "channel", "channelText", { required: true, channel_types: ["Text"] }),
        opt("String", "city", "city", { required: true, max_length: 100, autocomplete: true }),
        opt("String", "country", "country", { max_length: 80 }),
        opt("Integer", "method", "method", { autocomplete: true }),
        opt("Role", "role", "role"),
        opt("Boolean", "morning_evening", "morningEvening"),
      ]),
      sub("panel", "setPanel", [
        opt("Channel", "channel", "channelText", { required: true, channel_types: ["Text"] }),
        opt("Boolean", "everyone", "everyone"),
      ]),
      sub("create", "setCreate", [opt("Boolean", "everyone", "everyone")]),
      sub("server", "setServer", [
        opt("String", "city", "cityOpt", { max_length: 100, autocomplete: true }),
        opt("String", "country", "country", { max_length: 80 }),
        // offered by autocomplete: choices would pass the 8000 characters a command may have
        opt("String", "second", "secondLang", { max_length: 10, autocomplete: true }),
      ]),
      sub("off", "setOff", [
        opt("String", "feature", "feature", {
          required: true,
          choices: [...FEATURES, "adhan", "panel", "voice"].map((f) => ({ name: t(`feat_${f}`, "en"), name_localizations: localized(`feat_${f}`), value: f })),
        }),
      ]),
      sub("language", "setLanguage", [
        opt("String", "language", "language", { required: true, choices: LANGS.map((l) => ({ name: t("langName", l), value: l })) }),
      ]),
      sub("show", "setShow"),
    ],
  },
  {
    name: "jumuah", ...d("jumuah"),
    options: [
      sub("show", "jumuahShow", [privateOpt]),
      sub("setup", "jumuahSetup", [
        opt("Channel", "channel", "channelText", { required: true, channel_types: ["Text"] }),
        opt("String", "city", "cityOpt", { max_length: 100, autocomplete: true }),
        opt("String", "country", "country", { max_length: 80 }),
        opt("Role", "role", "role"),
        opt("Boolean", "khutbah", "khutbah"),
      ]),
      sub("stop", "jumuahStop"),
    ],
  },
  { name: "help", ...d("help") },
];

// ---- image cards ---------------------------------------------------------------------------------
/**
 * Draw a view's card, upload it and show it in the embed. `build(withCard)` makes the view.
 * Only automatic posts (and their first post at /setup) carry an image; commands answer in text.
 * Private answers cannot carry uploaded images: those, and any failure, get the text view.
 */
async function withCard(build, privately = false) {
  if (!privately) {
    try {
      const view = build(true);
      const id = await client.rest.uploadFile("attachments", renderAnyCard(view.card), "post.jpg", "image/jpeg");
      view.embeds[0].media(id);
      delete view.card;
      return view;
    } catch (error) {
      log.warn(`card: ${error.message}`);
    }
  }
  const view = build(false);
  delete view.card;
  return view;
}

/** A view as text, without its card */
function textOnly(view) {
  delete view.card;
  return view;
}

// ---- helpers ----------------------------------------------------------------------------------
/** In a server: the language set with /setup language (Arabic until set); in DMs: the person's app */
/** The role ids of the member behind an interaction */
const roleIds = (i) => {
  const roles = i.member?.roles ?? [];
  return [...(roles.cache?.keys?.() ?? roles)].map(String);
};
/**
 * The language of an answer: the room's (a server with a room per language), else the language
 * the member chose there, else the server's; in a DM the person's own
 */
const langOf = (i) => {
  if (!i.serverId) return pickLang(i.locale);
  const room = store.get(i.serverId, "chanlang", {})?.[i.channelId];
  if (room) return room;
  const mine = roleIds(i);
  const chosen = Object.entries(store.get(i.serverId, "langroles", {}) ?? {}).find(([, role]) => role && mine.includes(role));
  return chosen?.[0] ?? scheduler.lang(i.serverId);
};
const isPrivate = (i, fallback = false) => {
  const v = i.option("private");
  return v === undefined || v === null ? fallback : v === true;
};
const answer = (i, message, ephemeral) => i.reply({ ...message, ephemeral });
const say = (i, content) => i.reply({ content, ephemeral: true });
const canManage = (i) => i.has(Permissions.ManageChannel);
const optionNumber = (i, name) => {
  const v = i.option(name);
  return v === undefined || v === null || v === "" ? null : Number(v);
};
const mention = (id) => `<#${id}>`;

/** Run a handler; anything that throws gets a short answer instead of silence */
const guard = (fn) => async (i) => {
  try {
    await fn(i);
  } catch (error) {
    log.error(`${i.commandName ?? i.customId ?? "interaction"}: ${error?.stack ?? error}`);
    try {
      if (i.deferred && !i.replied) await i.editReply({ content: t("failed", langOf(i)) });
      else if (!i.replied) await say(i, t("failed", langOf(i)));
    } catch {
      /* the interaction is gone */
    }
  }
};
const needQuran = (fn) => guard(async (i) => {
  if (!quran.ready) return say(i, t("notReady", langOf(i)));
  return fn(i);
});

const surahOf = (i) => {
  const n = optionNumber(i, "surah");
  return Number.isInteger(n) && n >= 1 && n <= 114 ? n : null;
};

// ---- autocomplete --------------------------------------------------------------------------------
function surahChoices(i) {
  const lang = langOf(i);
  const q = String(i.focused?.value ?? "").trim().toLocaleLowerCase();
  const hits = [];
  for (let n = 1; n <= 114 && hits.length < 25; n++) {
    if (!q || String(n) === q || allSurahNames(n).some((name) => name.toLocaleLowerCase().includes(q))) {
      hits.push({ name: `${n}. ${surahName(n, lang)}`.slice(0, 100), value: n });
    }
  }
  return hits;
}
for (const command of ["quran", "ayah", "tafsir", "mushaf"]) client.autocomplete(command, "surah", surahChoices);

client.autocomplete("quran", "who", (i) => {
  const lang = langOf(i);
  const q = String(i.focused?.value ?? "");
  const list = findReciters(q, lang, 24).map((r) => ({ name: r.name, value: r.id }));
  if (!q) list.unshift({ name: t("rotate", lang), value: "rotate" });
  return list.slice(0, 25);
});
client.autocomplete("quran", "station", (i) =>
  findRadios(i.focused?.value, langOf(i)).map((r) => ({ name: r.name, value: r.id })),
);
/** Calculation methods in the server's language */
function methodOptions(i) {
  const lang = langOf(i);
  const q = String(i.focused?.value ?? "").trim().toLocaleLowerCase();
  return METHODS.filter((m) => !q || m.names.some((n) => n.toLocaleLowerCase().includes(q)))
    .map((m) => ({ name: methodName(m.id, lang).slice(0, 100), value: m.id }));
}
client.autocomplete("prayer", "method", methodOptions);
// cities from the first letters, in the asker's language (src/cities.js)
client.autocomplete("setup", "second", (i) => {
  const typed = String(i.focused?.value ?? "").toLowerCase();
  return LANGS.filter((l) => !typed || l.startsWith(typed) || t("langName", l).toLowerCase().includes(typed)).map((l) => ({ name: t("langName", l), value: l }));
});
for (const command of ["prayer", "setup", "jumuah"]) client.autocomplete(command, "city", (i) => findCities(i.focused?.value, langOf(i)));
client.autocomplete("setup", "method", methodOptions);

client.autocomplete("azkar", "chapter", (i) =>
  azkar.find(i.focused?.value, langOf(i)).map((c) => ({ name: `${c.id}. ${c.title}`.slice(0, 100), value: c.id })),
);

// ---- /quran: the voice station ---------------------------------------------------------------------
function nowText(station, lang) {
  const s = station?.state;
  if (!s?.enabled || !s.channelId) return t("stopped", lang);
  if (station.live) return t("khutbahLive", lang);
  if (s.radio) return t("nowRadio", lang, { radio: radioLabel(s.radio, lang), value: s.volume });
  return t("now", lang, {
    surah: surahName(s.surah, lang), n: s.surah, reciter: reciterName(station.currentReciter, lang), value: s.volume,
  });
}

/** Voice channels where the bot cannot simply be heard */
async function voiceWarning(channelId) {
  try {
    const channel = await client.rest.get(`/channels/${channelId}`);
    if (channel.voice?.stage) return "stage";
    if (channel.voice?.maker) return "maker";
  } catch (error) {
    log.warn(`could not read channel ${channelId}: ${error.message}`);
  }
  return null;
}

client.command("quran", guard(async (i) => {
  const lang = langOf(i);
  if (!i.serverId) return say(i, t("needServer", lang));
  const action = i.subcommand;
  if (action === "now") return say(i, nowText(stationOfInteraction(i), lang));
  if (!canManage(i)) return say(i, t("notAllowed", lang));
  log.info(`[${i.serverId}] /quran ${action} by ${i.user?.id}`);
  let station = stationOfInteraction(i);

  switch (action) {
    case "start": {
      const chosen = i.option("channel") ? String(i.option("channel")) : null;
      const main = stationFor(i.serverId);
      // the main bot recites somewhere else already: a helper bot takes this room
      if (chosen && voices.count && main.state.enabled && main.state.channelId && main.state.channelId !== chosen) {
        voices.setRoom(i.serverId, chosen, "always", lang);
        voices.forget(i.serverId);
        await voices.balance(i.serverId);
        if (voices.stationIn(chosen)) return say(i, t("startedHelper", lang, { channel: mention(chosen) }));
        const add = await voices.missing(i.serverId);
        return say(i, add.length
          ? t("addHelpers", lang, { links: add.map((h) => `[${h.name}](${h.url})`).join(" · ") })
          : t("noFreeVoice", lang));
      }
      station = main;
      const channelId = chosen ?? station.state.channelId;
      if (!channelId) return say(i, t("noVoiceChannel", lang));
      const warning = chosen ? await voiceWarning(chosen) : null;
      await station.start(channelId);
      let text = t("started", lang, { channel: mention(channelId) });
      if (warning === "stage") text += "\n⚠ Stage: the bot is heard only after a moderator makes it a speaker.";
      if (warning === "maker") text += "\n⚠ This channel makes a new room for each member; pick a normal voice channel.";
      return say(i, text);
    }
    case "stop": {
      // a helper's room: the helper leaves and the room is no longer served
      const helperRoom = [...voices.stations].find(([, s]) => s.station === station)?.[0];
      if (helperRoom) {
        voices.setRoom(i.serverId, helperRoom, null);
        await voices.balance(i.serverId);
      } else {
        await station.stop();
      }
      return say(i, t("stoppedNow", lang));
    }
    case "surah": {
      const n = surahOf(i);
      if (!n) return say(i, nowText(station, lang));
      station.playSurah(n);
      if (!station.state.enabled && station.state.channelId) await station.start();
      return say(i, t("surahSet", lang, { surah: surahName(n, lang) }));
    }
    case "reciter": {
      const id = String(i.option("who") ?? "");
      if (!knownReciter(id)) return say(i, t("unknownReciter", lang));
      station.setReciter(id);
      return say(i, t("reciterSet", lang, { reciter: reciterName(id, lang) }));
    }
    case "radio": {
      const id = String(i.option("station") ?? "");
      if (!radio(id)) return say(i, t("unknownRadio", lang));
      station.setRadio(id);
      if (!station.state.enabled && station.state.channelId) await station.start();
      return say(i, t("radioSet", lang, { radio: radioLabel(id, lang) }));
    }
    case "next":
    case "previous":
      if (action === "next") station.next();
      else station.previous();
      return say(i, t("surahSet", lang, { surah: surahName(station.state.surah, lang) }));
    case "volume": {
      const v = Math.min(100, Math.max(0, Math.trunc(Number(i.option("percent"))) || 0));
      station.setVolume(v);
      return say(i, t("volumeSet", lang, { value: v }));
    }
    case "247": {
      const on = i.option("on") === true;
      station.setLoop(on);
      return say(i, t(on ? "loopOn" : "loopOff", lang));
    }
    default:
      return say(i, nowText(station, lang));
  }
}));

// ---- reading -------------------------------------------------------------------------------------
client.command("ayah", needQuran(async (i) => {
  const lang = langOf(i);
  if (i.subcommand === "random") {
    const at = quran.random();
    return answer(i, ayahView(quran, at.surah, at.ayah, lang), isPrivate(i));
  }
  const s = surahOf(i);
  const a = optionNumber(i, "ayah");
  if (!s || !quran.valid(s, a)) {
    return say(i, t("noAyah", lang, { surah: s ? surahName(s, lang) : "?", count: s ? quran.surah(s).ayahs : "?" }));
  }
  return answer(i, ayahView(quran, s, a, lang), isPrivate(i));
}));

client.command("tafsir", needQuran(async (i) => {
  const lang = langOf(i);
  const s = surahOf(i);
  const a = optionNumber(i, "ayah");
  if (!s || !quran.valid(s, a)) {
    return say(i, t("noAyah", lang, { surah: s ? surahName(s, lang) : "?", count: s ? quran.surah(s).ayahs : "?" }));
  }
  return answer(i, tafsirView(quran, s, a, lang), isPrivate(i));
}));

client.command("search", needQuran(async (i) => {
  const lang = langOf(i);
  const q = String(i.option("query") ?? "").trim();
  const found = quran.search(q, lang, 50);
  if (!found.total) return say(i, t("searchNone", lang, { q }));
  return answer(i, searchView(quran, remember(q, lang, found), 1, lang), isPrivate(i));
}));

client.command("mushaf", needQuran(async (i) => {
  const s = surahOf(i);
  const page = optionNumber(i, "page") ?? (s ? quran.pageOfSurah(s) : 1);
  return answer(i, mushafView(quran, page, langOf(i)), isPrivate(i, true));
}));

client.command("duas", needQuran(async (i) => {
  const lang = langOf(i);
  const privately = isPrivate(i);
  await i.deferReply({ ephemeral: privately });
  return i.editReply(textOnly(duasView(quran, 0, lang)));
}));

client.command("azkar", guard(async (i) => {
  const lang = langOf(i);
  const id = optionNumber(i, "chapter") ?? MORNING_EVENING;
  const chapter = azkar.chapter(id);
  if (!chapter) return say(i, t(azkar.chapters.length ? "unknownChapter" : "notReady", lang));
  await i.deferReply({ ephemeral: isPrivate(i) });
  const items = await azkar.items(id);
  if (!items.length) return i.editReply({ content: t("failed", lang) });
  return i.editReply(textOnly(azkarView(chapter, items, 0, lang)));
}));

client.command("names", guard(async (i) => {
  const lang = langOf(i);
  if (!names.length) return say(i, t("notReady", lang));
  return answer(i, namesView(names, 1, lang), isPrivate(i));
}));

client.command("tasbih", guard(async (i) => {
  const dhikr = Math.min(TASBIH.length - 1, Math.max(0, optionNumber(i, "dhikr") ?? 0));
  return answer(i, tasbihView(dhikr, 0, 33, langOf(i)), true);
}));

client.command("prayer", guard(async (i) => {
  const lang = langOf(i);
  const { city, country } = splitCity(i.option("city"), String(i.option("country") ?? "").trim());
  const method = optionNumber(i, "method") ?? 4;
  await i.deferReply({ ephemeral: isPrivate(i) });
  try {
    const result = await prayer.forCity({ city, country, method });
    return await i.editReply(textOnly(prayerView(result, lang)));
  } catch (error) {
    log.warn(`prayer ${city}: ${error.message}`);
    return i.editReply({ content: t("cityNotFound", lang, { city }) });
  }
}));

client.command("hijri", guard(async (i) => {
  const lang = langOf(i);
  const gregorian = new Intl.DateTimeFormat(lang === "ar" ? "ar-SY" : lang, { dateStyle: "full" }).format(new Date());
  const embed = new EmbedBuilder()
    .setTitle(t("hijriTitle", lang))
    .setDescription(`**${hijri(new Date(), lang)}**\n${gregorian}`)
    .setFooter({ text: t("hijriNote", lang) })
    .setColor(COLOR);
  return answer(i, { embeds: [embed] }, isPrivate(i));
}));

client.command("help", guard((i) => answer(i, helpView(langOf(i)), true)));

// ---- quiz --------------------------------------------------------------------------------------------
client.command("quiz", needQuran(async (i) => {
  const lang = langOf(i);
  if (!i.serverId) return say(i, t("needServer", lang));
  switch (i.subcommand) {
    case "start": {
      if (quizzes.running(i.channelId)) return say(i, t("quizRunning", lang));
      const rounds = Math.min(20, Math.max(1, optionNumber(i, "rounds") ?? 5));
      const seconds = Math.min(60, Math.max(10, optionNumber(i, "seconds") ?? 20));
      await i.reply({ content: t("quizStarted", lang) });
      void quizzes
        .start({ serverId: i.serverId, channelId: i.channelId, rounds, seconds, lang })
        .catch((error) => log.error(`quiz: ${error?.stack ?? error}`));
      return;
    }
    case "stop":
      if (!quizzes.running(i.channelId)) return say(i, t("noQuiz", lang));
      if (!canManage(i)) return say(i, t("notAllowed", lang));
      quizzes.stop(i.channelId);
      return say(i, t("quizStopped", lang));
    case "points": {
      const user = i.option("user") ? String(i.option("user")) : i.user.id;
      const { points, rank } = store.points(i.serverId, user);
      return say(i, points ? t("pointsLine", lang, { user: `<@${user}>`, points, rank }) : t("noPoints", lang, { user: `<@${user}>` }));
    }
    default: {
      const top = store.top(i.serverId, 10);
      if (!top.length) return say(i, t("noTop", lang));
      const embed = new EmbedBuilder()
        .setTitle(t("topTitle", lang))
        .setDescription(top.map((r, k) => `**${k + 1}.** <@${r.user}> · ${r.points}`).join("\n"))
        .setColor(COLOR);
      return answer(i, { embeds: [embed] }, false);
    }
  }
}));

// ---- setup ----------------------------------------------------------------------------------------------
client.command("setup", needQuran(async (i) => {
  const lang = langOf(i);
  if (!i.serverId) return say(i, t("needServer", lang));
  if (!canManage(i)) return say(i, t("notAllowed", lang));
  const server = i.serverId;
  const postLang = scheduler.lang(server);
  const action = i.subcommand;
  log.info(`[${server}] /setup ${action} by ${i.user?.id}`);

  if (FEATURES.includes(action)) {
    const channel = String(i.option("channel"));
    const every = optionNumber(i, "every");
    const role = i.option("role") ? String(i.option("role")) : null;
    await i.deferReply({ ephemeral: true });
    // a first post now shows the setting works and that the bot may post there
    const message = await scheduler.build(action, postLang);
    try {
      await client.send(channel, message);
    } catch {
      return i.editReply({ content: t("cantPost", lang, { channel: mention(channel) }) });
    }
    store.set(server, `auto:${action}`, { channel, every, role, last: Date.now() });
    return i.editReply({
      content: t("setupSaved", lang, { feature: t(`feat_${action}`, lang), channel: mention(channel), every: interval(every, lang) }),
    });
  }

  switch (action) {
    case "panel": {
      const channel = String(i.option("channel"));
      await i.deferReply({ ephemeral: true });
      try {
        await panels.post(server, channel, i.option("everyone") === true);
      } catch (error) {
        log.warn(`[${server}] panel: ${error.message}`);
        store.delete(server, "panel");
        return i.editReply({ content: t("cantPost", lang, { channel: mention(channel) }) });
      }
      return i.editReply({ content: t("panelPosted", lang, { channel: mention(channel) }) });
    }
    case "server": {
      // the whole Quran setup in this server: rooms, a reviewer role, the features, a welcome
      await i.deferReply({ ephemeral: true });
      const picked = splitCity(i.option("city"), String(i.option("country") ?? "").trim());
      const city = picked.city || "Makkah";
      const country = picked.country || (city === "Makkah" ? "Saudi Arabia" : "");
      let home;
      try {
        const second = i.option("second");
        const langs = server === HOME ? HOME_LANGS : [postLang, ...(second && LANGS.includes(String(second)) ? [String(second)] : [])];
        home = await buildHome({ client, store, server, me: client.user?._id ?? client.user?.id, panels, stationFor, voices, log, lang: postLang, langs, city, country, owner: server === HOME });
      } catch (error) {
        log.warn(`[${server}] /setup server: ${error.message}`);
        return i.editReply({ content: t("createFailed", lang) });
      }
      const own = home.langs[lang] ?? home.langs[postLang] ?? Object.values(home.langs)[0] ?? {};
      if (!Object.keys(own).length) return i.editReply({ content: t("createFailed", lang) });
      return i.editReply({
        content: home.missing.length
          ? t("serverPartial", lang, { n: home.missing.length })
          : t("serverDone", lang, { welcome: mention(home.shared.start ?? own.welcome), inbox: mention(own.inbox) }),
      });
    }
    case "create": {
      await i.deferReply({ ephemeral: true });
      let textId;
      let voiceId;
      try {
        const category = await client.servers.ensureCategory(server, t("catName", postLang));
        const text = await client.channels.create(server, { name: t("textName", postLang), description: t("textTopic", postLang), category });
        const voice = await client.channels.create(server, { name: t("voiceName", postLang), type: "Voice", category });
        textId = text._id ?? text.id;
        voiceId = voice._id ?? voice.id;
      } catch (error) {
        log.warn(`[${server}] create rooms: ${error.message}`);
        return i.editReply({ content: t("createFailed", lang) });
      }
      await lockRooms(server, textId, voiceId);
      await stationFor(server).start(voiceId);
      try {
        await panels.post(server, textId, i.option("everyone") === true);
      } catch (error) {
        log.warn(`[${server}] panel: ${error.message}`);
      }
      return i.editReply({ content: t("createDone", lang, { text: mention(textId), voice: mention(voiceId) }) });
    }
    case "adhan": {
      const cfg = {
        channel: String(i.option("channel")),
        ...splitCity(i.option("city"), String(i.option("country") ?? "").trim()),
        method: optionNumber(i, "method") ?? 4,
        role: i.option("role") ? String(i.option("role")) : null,
        morningEvening: i.option("morning_evening") !== false,
      };
      await i.deferReply({ ephemeral: true });
      let result;
      try {
        result = await prayer.forCity(cfg);
      } catch {
        return i.editReply({ content: t("cityNotFound", lang, { city: cfg.city }) });
      }
      // today's times in the channel: shows the city is right and that the bot may post there
      try {
        await client.send(cfg.channel, textOnly(prayerView(result, postLang)));
      } catch {
        return i.editReply({ content: t("cantPost", lang, { channel: mention(cfg.channel) }) });
      }
      store.set(server, "adhan", cfg);
      return i.editReply({
        content: t("adhanSaved", lang, { channel: mention(cfg.channel), city: cfg.city, me: t(cfg.morningEvening ? "on" : "off", lang) }),
      });
    }
    case "off": {
      const feature = String(i.option("feature"));
      if (feature === "voice") await stationFor(server).stop();
      else store.delete(server, ["adhan", "panel"].includes(feature) ? feature : `auto:${feature}`);
      return say(i, t("setupOff", lang, { feature: t(`feat_${feature}`, lang) }));
    }
    case "language": {
      const value = String(i.option("language"));
      if (!LANGS.includes(value)) return say(i, t("failed", lang));
      store.set(server, "lang", value);
      panels.schedule(server, 500);
      // the answer already in the new language
      return say(i, t("setupLang", value, { lang: t("langName", value) }));
    }
    default: {
      const line = (feature) => {
        const v = store.get(server, `auto:${feature}`);
        return v?.channel ? `${mention(v.channel)} · ${interval(v.every, lang)}${v.role ? ` · <@&${v.role}>` : ""}` : t("notSet", lang);
      };
      const adhan = store.get(server, "adhan");
      const panel = store.get(server, "panel");
      const jumuah = store.get(server, "jumuah");
      const station = stationFor(server, false);
      const embed = new EmbedBuilder()
        .setTitle(t("setupTitle", lang))
        .setColor(COLOR)
        .addFields(
          {
            name: t("feat_voice", lang),
            value: station?.state.channelId ? `${mention(station.state.channelId)} · ${nowText(station, lang)}` : t("notSet", lang),
          },
          ...FEATURES.map((f) => ({ name: t(`feat_${f}`, lang), value: line(f), inline: true })),
          {
            name: t("feat_adhan", lang),
            value: adhan?.channel ? `${mention(adhan.channel)} · ${adhan.city}${adhan.country ? `, ${adhan.country}` : ""}` : t("notSet", lang),
          },
          {
            name: t("feat_jumuah", lang),
            value: jumuah?.channel ? `${mention(jumuah.channel)} · ${jumuah.city}${jumuah.khutbah ? ` · ${t("khutbahLive", lang)}` : ""}` : t("notSet", lang),
          },
          { name: t("feat_panel", lang), value: panel?.channel ? `${mention(panel.channel)} · ${t(panel.everyone ? "panelEveryone" : "panelModsOnly", lang)}` : t("notSet", lang), inline: true },
          { name: CMD.language[LANGS.indexOf(lang)], value: t("langName", postLang), inline: true },
        );
      return answer(i, { embeds: [embed] }, true);
    }
  }
}));

// ---- Friday ----------------------------------------------------------------------------------------------
client.command("jumuah", needQuran(async (i) => {
  const lang = langOf(i);
  const action = i.subcommand;
  if (action === "show") {
    const privately = isPrivate(i);
    await i.deferReply({ ephemeral: privately });
    return i.editReply(textOnly(jumuahView(quran, "sunan", lang, { kahfAudio: kahfAudio(i.serverId) })));
  }
  if (!i.serverId) return say(i, t("needServer", lang));
  if (!canManage(i)) return say(i, t("notAllowed", lang));
  const server = i.serverId;
  log.info(`[${server}] /jumuah ${action} by ${i.user?.id}`);
  if (action === "stop") {
    store.delete(server, "jumuah");
    stationFor(server, false)?.setLive(null);
    return say(i, t("jumuahOff", lang));
  }
  const adhan = store.get(server, "adhan");
  const typed = splitCity(i.option("city"), String(i.option("country") ?? "").trim());
  const cfg = {
    channel: String(i.option("channel")),
    city: typed.city || adhan?.city,
    country: typed.city ? typed.country : (adhan?.country ?? ""),
    method: adhan?.method ?? 4,
    role: i.option("role") ? String(i.option("role")) : null,
    khutbah: i.option("khutbah") === true,
  };
  if (!cfg.city) return say(i, t("jumuahNeedCity", lang));
  await i.deferReply({ ephemeral: true });
  try {
    await prayer.forCity(cfg);
  } catch {
    return i.editReply({ content: t("cityNotFound", lang, { city: cfg.city }) });
  }
  // the sunnahs in the channel: shows that the bot may post there
  try {
    await client.send(cfg.channel, await withCard((card) => jumuahView(quran, "sunan", scheduler.lang(server), { kahfAudio: kahfAudio(server) }, card)));
  } catch {
    return i.editReply({ content: t("cantPost", lang, { channel: mention(cfg.channel) }) });
  }
  store.set(server, "jumuah", cfg);
  void scheduler.tick();
  return i.editReply({
    content: t("jumuahSaved", lang, { channel: mention(cfg.channel), city: cfg.city, khutbah: t(cfg.khutbah ? "on" : "off", lang) }),
  });
}));

// ---- buttons -------------------------------------------------------------------------------------------------
const parts = (i) => String(i.customId).split(":");

client.component("ayah:", needQuran(async (i) => {
  const [, kind, s, a, view, fresh] = parts(i);
  if (kind !== "go") return i.deferUpdate();
  const message = ayahView(quran, Number(s), Number(a), langOf(i), view === "f" ? "f" : "t");
  return fresh ? i.reply({ ...message, ephemeral: true }) : i.update(message);
}));

client.component("mushaf:", needQuran(async (i) => {
  const [, kind, page] = parts(i);
  const lang = langOf(i);
  if (kind === "open") return i.reply({ ...mushafView(quran, Number(page), lang), ephemeral: true });
  if (kind === "goto") {
    return i.showModal(
      new ModalBuilder()
        .setCustomId("mushaf-goto")
        .setTitle(t("gotoTitle", lang))
        .addLabelComponents(
          new LabelBuilder().setLabel(t("gotoLabel", lang)).setTextInputComponent((input) =>
            input.setCustomId("page").setStyle(TextInputStyle.Short).setMinLength(1).setMaxLength(7),
          ),
        ),
    );
  }
  return i.update(mushafView(quran, Number(page), lang));
}));

/** "36", "٣٦" or "2:255" → a page of the mushaf */
function pageFromInput(text) {
  const value = String(text).trim().replace(/[٠-٩]/g, (c) => String("٠١٢٣٤٥٦٧٨٩".indexOf(c)));
  const match = /^(\d{1,3})\s*[:：.]\s*(\d{1,3})$/.exec(value);
  if (match && quran.valid(Number(match[1]), Number(match[2]))) return quran.info(Number(match[1]), Number(match[2])).page;
  if (/^\d{1,3}$/.test(value)) return Math.min(604, Math.max(1, Number(value)));
  return 1;
}

client.modal("mushaf-goto", needQuran(async (i) => {
  const message = mushafView(quran, pageFromInput(i.fields.getTextInputValue("page")), langOf(i));
  try {
    await i.update(message);
  } catch {
    await i.reply({ ...message, ephemeral: true });
  }
}));

client.component("search:", needQuran(async (i) => {
  const [, key, page] = parts(i);
  return i.update(searchView(quran, key, Number(page), langOf(i)));
}));

client.component("azkar:", guard(async (i) => {
  const [, kind, id, k] = parts(i);
  const lang = langOf(i);
  const chapter = azkar.chapter(id);
  if (!chapter) return say(i, t("unknownChapter", lang));
  const items = await azkar.items(id);
  if (kind === "open") return i.reply({ ...azkarView(chapter, items, Number(k), lang), ephemeral: true });
  return i.update(textOnly(azkarView(chapter, items, Number(k), lang)));
}));

client.component("duas:", needQuran(async (i) => {
  const lang = langOf(i);
  return i.update(textOnly(duasView(quran, Number(parts(i)[2]), lang)));
}));
client.component("names:", guard(async (i) => i.update(namesView(names, Number(parts(i)[2]), langOf(i)))));
client.component("tasbih:", guard(async (i) => {
  const [, , dhikr, n, goal] = parts(i);
  return i.update(tasbihView(Number(dhikr), Number(n), Number(goal), langOf(i)));
}));

// ---- the live panel -------------------------------------------------------------------------------------------
/** The text room shows the panel only (members cannot write); the voice room hears the bot only */
async function lockRooms(server, textId, voiceId) {
  const me = client.user?._id ?? client.user?.id;
  const step = async (what, fn) => {
    try {
      await fn();
      return true;
    } catch (error) {
      log.warn(`[${server}] ${what}: ${error.message}`);
      return false;
    }
  };
  // the bot's own rights first: deny everyone only if the bot keeps its own
  if (await step("panel room rights", () => client.channels.setMemberPermissions(textId, me, VIEW + SEND))) {
    await step("panel room read-only", () => client.channels.setPermissions(textId, "default", 0, SEND));
  }
  if (await step("voice room rights", () => client.channels.setMemberPermissions(voiceId, me, VIEW + CONNECT + SPEAK))) {
    await step("voice room listen-only", () => client.channels.setPermissions(voiceId, "default", 0, SPEAK));
  }
}

client.component("video:", guard((i) => daily.onButton(i, canManage)));
client.component("sub:", guard((i) => submissions.onButton(i)));

// the language buttons of a server's start room: that language's rooms and answers
client.component("lang:", guard(async (i) => {
  const wanted = parts(i)[1];
  if (!i.serverId || !LANGS.includes(wanted)) return i.deferUpdate();
  try {
    const done = await chooseLanguage({ client, store, server: i.serverId, user: i.user.id, lang: wanted });
    return say(i, t(done ? "langChosen" : "failed", done ?? langOf(i)));
  } catch (error) {
    // nobody may change the owner's roles; they see every room anyway
    const owner = await client.servers.fetch(i.serverId).then((s) => s.owner).catch(() => null);
    if (owner === i.user.id) return say(i, t("langOwner", wanted));
    throw error;
  }
}));

client.component("panel:", guard(async (i) => {
  const lang = langOf(i);
  const server = i.serverId;
  if (!server) return say(i, t("needServer", lang));
  const cfg = store.get(server, "panel") ?? {};
  if (!cfg.everyone && !canManage(i)) return say(i, t("notAllowed", lang));
  const station = stationOfInteraction(i);
  const action = parts(i)[1];
  log.info(`[${server}] panel ${action} by ${i.user?.id}`);
  switch (action) {
    case "prev":
      station.previous();
      break;
    case "next":
      station.next();
      break;
    case "toggle":
      if (station.state.enabled) await station.stop();
      else if (station.state.channelId) await station.start();
      break;
    case "down":
      station.setVolume(Math.max(0, station.state.volume - 10));
      break;
    case "up":
      station.setVolume(Math.min(100, station.state.volume + 10));
      break;
    case "reciter": {
      const id = String(i.values?.[0] ?? "");
      if (knownReciter(id)) station.setReciter(id);
      break;
    }
    case "surah":
      return i.showModal(
        new ModalBuilder()
          .setCustomId("panel-surah")
          .setTitle(t("btnChooseSurah", lang))
          .addLabelComponents(
            new LabelBuilder().setLabel(t("chooseSurahLabel", lang)).setTextInputComponent((input) =>
              input.setCustomId("surah").setStyle(TextInputStyle.Short).setMinLength(1).setMaxLength(30),
            ),
          ),
      );
    default:
      return i.deferUpdate();
  }
  // acknowledge at once, then edit the panel (an ordinary message, not this interaction's answer);
  // drawing and uploading its card takes a moment
  await i.deferUpdate();
  return panels.refresh(server);
}));

client.modal("panel-surah", guard(async (i) => {
  const lang = langOf(i);
  const server = i.serverId;
  const cfg = store.get(server, "panel") ?? {};
  if (!cfg.everyone && !canManage(i)) return say(i, t("notAllowed", lang));
  const n = findSurah(i.fields.getTextInputValue("surah"));
  if (!n) return say(i, t("unknownSurah", lang));
  const station = stationOfInteraction(i);
  station.playSurah(n);
  if (!station.state.enabled && station.state.channelId) await station.start();
  log.info(`[${server}] panel surah ${n} by ${i.user?.id}`);
  try {
    await i.deferUpdate();
    await panels.refresh(server);
  } catch {
    await say(i, t("surahSet", lang, { surah: surahName(n, lang) }));
  }
}));

client.component("quiz:", guard(async (i) => {
  const text = quizzes.answer(i.customId, i.user.id, langOf(i));
  return text ? say(i, text) : i.deferUpdate();
}));

// ---- start --------------------------------------------------------------------------------------------------
/** The first version kept one station in a JSON file and QURAN_CHANNEL_ID; carry it over once */
async function migrate() {
  const channelId = env.QURAN_CHANNEL_ID;
  if (!channelId) return;
  let serverId;
  try {
    serverId = (await client.rest.get(`/channels/${channelId}`)).server;
  } catch (error) {
    log.warn(`QURAN_CHANNEL_ID: could not read channel ${channelId}: ${error.message}`);
    return;
  }
  if (!serverId || store.get(serverId, "voice")) return;
  let old = {};
  try {
    old = JSON.parse(await readFile(env.QURAN_STATE_FILE ?? join(DATA_DIR, "state.json"), "utf8"));
  } catch {
    /* none */
  }
  const state = { ...old, channelId, enabled: old.enabled ?? true };
  if (!old.reciter && env.QURAN_RECITER) state.reciter = env.QURAN_RECITER;
  if (old.volume === undefined && env.QURAN_VOLUME) state.volume = Number(env.QURAN_VOLUME);
  store.set(serverId, "voice", state);
  log.info(`[${serverId}] took over voice channel ${channelId} from QURAN_CHANNEL_ID`);
}

await client.login();
log.info(`signed in as ${client.user?.username}`);

if (env.QURAN_SYNC_COMMANDS !== "0") {
  try {
    await client.syncCommands(COMMANDS);
    log.info(`${COMMANDS.length} slash commands synced`);
  } catch (error) {
    log.error(`could not sync commands: ${error.message}`);
  }
}

// The catalogue first, so saved reciters and radios are known before the stations start
await loadCatalogue({ cacheDir: CACHE_DIR, log });
await migrate();
for (const { server, value } of store.all("voice")) {
  if (value?.channelId && value.enabled) void stationFor(server).start();
}
void showStatus();
if (HELPER_TOKENS.length) {
  voices.helpers = await loginHelpers({ tokens: HELPER_TOKENS, Client, apiUrl: env.ZRZUR_API_URL, wsUrl: env.ZRZUR_WS_URL, log, status: t("helperStatus", STATUS_LANG) });
  log.info(`${voices.count} helper voice${voices.count === 1 ? "" : "s"}`);
}
// a room left empty is freed a minute later: look every 20 seconds
setInterval(() => void voices.balanceAll(), 20_000).unref?.();
setTimeout(() => void voices.balanceAll(), 8_000).unref?.();

// The texts load in the background; commands that need them say so until then
(async () => {
  try {
    await quran.load();
  } catch (error) {
    log.error(`Quran text: ${error.message}`);
  }
  try {
    await azkar.load();
  } catch (error) {
    log.error(`azkar: ${error.message}`);
  }
  names = await loadNames({ cacheDir: CACHE_DIR, log });
  scheduler.start();
  panels.refreshAll();
  if (HOME) {
    try {
      const home = await buildHome({ client, store, server: HOME, me: client.user?._id ?? client.user?.id, panels, stationFor, voices, log, langs: HOME_LANGS, owner: true });
      // the daily video is reviewed in the bot's own server unless .env names another room
      daily.config.review ??= home.shared.dailyReview ?? null;
      daily.config.reviewRole = home.role ?? null;
    } catch (error) {
      log.error(`home server ${HOME}: ${error.message}`);
    }
  }
  daily.start();
  setInterval(() => {
    for (const { server } of store.all("submissions")) void submissions.expire(server);
  }, 3_600_000);
})();

let stopping = false;
async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  log.info(`${signal}: saving and leaving voice`);
  scheduler.stop();
  daily.stop();
  await Promise.all([...stations.values()].map((s) => s.close()));
  await Promise.all([...stations.values()].map((s) => s.running?.catch(() => {})));
  await voices.close();
  store.close();
  try { await dispose(); } catch {}
  process.exit(0);
}
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("unhandledRejection", (error) => log.error(`unhandled: ${error?.stack ?? error}`));
