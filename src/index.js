// Quran bot for Zrzur: recites the Quran in one voice channel, around the clock.
//
//   ZRZUR_BOT_TOKEN=... QURAN_CHANNEL_ID=... node src/index.js
//
// See README.md for every setting.
import { Client, Permissions } from "@zrzur/sdk/bot";
import { dispose } from "@livekit/rtc-node";
import { Station } from "./station.js";
import { RECITER_IDS, RECITERS } from "./reciters.js";
import { localizations, pickLang, reciterName, surahName, t, CMD } from "./i18n.js";

const env = process.env;
const required = (name) => {
  if (!env[name]) {
    console.error(`${name} is not set (see README.md)`);
    process.exit(1);
  }
  return env[name];
};

const TOKEN = required("ZRZUR_BOT_TOKEN");
const CHANNEL_ID = required("QURAN_CHANNEL_ID");
const STATUS_LANG = pickLang(env.QURAN_STATUS_LANG ?? "ar");

const log = {
  info: (m) => console.log(new Date().toISOString(), "info ", m),
  warn: (m) => console.warn(new Date().toISOString(), "warn ", m),
  error: (m) => console.error(new Date().toISOString(), "error", m),
};

const client = new Client({ token: TOKEN, apiUrl: env.ZRZUR_API_URL, wsUrl: env.ZRZUR_WS_URL });
client.on?.("error", (error) => log.error(`gateway: ${error?.message ?? error}`));

const station = new Station({
  voice: client.voice,
  channelId: CHANNEL_ID,
  stateFile: env.QURAN_STATE_FILE ?? "./data/state.json",
  ffmpeg: env.FFMPEG_PATH ?? "ffmpeg",
  log,
});

// First start only: settings from the environment. After that the saved state wins,
// so what moderators chose survives a restart.
const envDefaults = {};
if (env.QURAN_RECITER) envDefaults.reciter = env.QURAN_RECITER;
if (env.QURAN_VOLUME) envDefaults.volume = Number(env.QURAN_VOLUME);
await station.load(envDefaults);

// ---- status text: "القرآن الكريم: سورة الفاتحة، مشاري راشد العفاسي" ----------------
let lastStatus = "";
async function showStatus() {
  const s = station.state;
  const text = s.enabled
    ? t("status", STATUS_LANG, {
        surah: surahName(s.surah, STATUS_LANG),
        reciter: reciterName(station.currentReciter, STATUS_LANG),
      })
    : t("stopped", STATUS_LANG);
  if (text === lastStatus || !client.user) return;
  lastStatus = text;
  try {
    await client.user.setPresence({ status: s.enabled ? "online" : "idle", activities: [{ name: text.slice(0, 128) }] });
  } catch (error) {
    lastStatus = "";
    log.warn(`could not set status: ${error.message}`);
  }
}
station.onChange(() => void showStatus());

// ---- commands -------------------------------------------------------------------------
let serverId = null; // the server of the voice channel; commands elsewhere are refused

const desc = (key) => ({ description: CMD[key][0], description_localizations: localizations(key) });

const COMMANDS = [
  {
    name: "quran",
    ...desc("quran"),
    options: [
      { type: "SubCommand", name: "start", ...desc("start") },
      { type: "SubCommand", name: "stop", ...desc("stop") },
      {
        type: "SubCommand", name: "surah", ...desc("surah"),
        options: [{ type: "Integer", name: "number", ...desc("number"), required: true, min_value: 1, max_value: 114 }],
      },
      {
        type: "SubCommand", name: "reciter", ...desc("reciter"),
        options: [{
          type: "String", name: "who", ...desc("who"), required: true,
          choices: [...RECITER_IDS, "rotate"].map((id) => ({
            name: reciterName(id, "en"),
            name_localizations: { ar: reciterName(id, "ar") },
            value: id,
          })),
        }],
      },
      { type: "SubCommand", name: "next", ...desc("next") },
      {
        type: "SubCommand", name: "volume", ...desc("volume"),
        options: [{ type: "Integer", name: "percent", ...desc("percent"), required: true, min_value: 0, max_value: 100 }],
      },
      { type: "SubCommand", name: "now", ...desc("now") },
      {
        type: "SubCommand", name: "247", ...desc("247"),
        options: [{ type: "Boolean", name: "on", ...desc("on"), required: true }],
      },
    ],
  },
];

function nowText(lang) {
  const s = station.state;
  if (!s.enabled) return t("stopped", lang);
  return t("now", lang, {
    surah: surahName(s.surah, lang),
    n: s.surah,
    reciter: reciterName(station.currentReciter, lang),
    value: s.volume,
  });
}

client.command("quran", async (i) => {
  const lang = pickLang(i.locale);
  const reply = (content) => i.reply({ content, ephemeral: true });
  const sub = i.subcommand;

  if (serverId && i.serverId !== serverId) return reply(t("wrongServer", lang));
  if (sub === "now") return reply(nowText(lang));
  if (!i.has(Permissions.ManageChannel)) return reply(t("notAllowed", lang));

  log.info(`/quran ${sub} by ${i.user?.id}`);
  switch (sub) {
    case "start":
      station.start();
      return reply(t("started", lang));
    case "stop":
      await station.stop();
      return reply(t("stoppedNow", lang));
    case "surah": {
      const n = Number(i.option("number"));
      if (!Number.isInteger(n) || n < 1 || n > 114) return reply(nowText(lang));
      station.playSurah(n);
      if (!station.state.enabled) station.start();
      return reply(t("surahSet", lang, { surah: surahName(n, lang) }));
    }
    case "reciter": {
      const id = String(i.option("who"));
      if (id !== "rotate" && !RECITERS[id]) return reply(nowText(lang));
      station.setReciter(id);
      return reply(t("reciterSet", lang, { reciter: reciterName(id, lang) }));
    }
    case "next":
      station.next();
      return reply(t("surahSet", lang, { surah: surahName(station.state.surah, lang) }));
    case "volume": {
      const v = Math.min(100, Math.max(0, Math.trunc(Number(i.option("percent")))));
      station.setVolume(v);
      return reply(t("volumeSet", lang, { value: v }));
    }
    case "247": {
      const on = i.option("on") === true;
      station.setLoop(on);
      return reply(t(on ? "loopOn" : "loopOff", lang));
    }
    default:
      return reply(nowText(lang));
  }
});

// ---- start ------------------------------------------------------------------------------
await client.login();
log.info(`signed in as ${client.user?.username}`);

try {
  const channel = await client.rest.get(`/channels/${CHANNEL_ID}`);
  serverId = channel.server ?? null;
  if (!channel.voice) log.warn(`channel ${CHANNEL_ID} does not look like a voice channel`);
  else if (channel.voice.stage)
    log.warn(`channel ${CHANNEL_ID} is a stage: only speakers may talk there, so the bot is heard only after a moderator makes it a speaker. A normal voice channel is simpler.`);
  else if (channel.voice.maker)
    log.warn(`channel ${CHANNEL_ID} makes a new room for whoever joins it; pick a normal voice channel instead`);
} catch (error) {
  log.warn(`could not read channel ${CHANNEL_ID}: ${error.message}`);
}

if (env.QURAN_SYNC_COMMANDS !== "0") {
  try {
    await client.syncCommands(COMMANDS);
    log.info("slash commands synced");
  } catch (error) {
    log.error(`could not sync commands: ${error.message}`);
  }
}

void showStatus();
const running = station.run();

let stopping = false;
async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  log.info(`${signal}: saving and leaving voice`);
  await station.close();
  await running.catch(() => {});
  try { await dispose(); } catch {}
  process.exit(0);
}
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("unhandledRejection", (error) => log.error(`unhandled: ${error?.stack ?? error}`));
