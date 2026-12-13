// A whole Quran server in one command (Maher, 2026-12-13): the bot is for any server that adds
// it, so /setup server builds, in the server it is run in, everything below, and run again it
// adds only what is missing. (The bot's own server, QURAN_HOME_SERVER, is built the same way at
// each start, with one more room: the daily video's review.)
//  - the rooms: welcome, Quran videos, ayah of the day, azkar, duas, prayer times; the member
//    videos (send one, the gallery), chat, quiz; the recitation panel and its 24-hour voice room;
//    two private review rooms for the video reviewers;
//  - a "Video reviewer" role that sees the review rooms;
//  - the features, as /setup would set them: language, ayahs, azkar, duas, the adhan and the
//    Friday posts for Makkah, the panel and the recitation, the member videos, the daily video's
//    review and its gallery.
// What it made is kept under the server's "home" setting.
import { Permissions } from "@zrzur/sdk/bot";
import { t } from "./i18n.js";

const P = Permissions;
const READ = P.ViewChannel + P.ReadMessageHistory;
const WRITE = READ + P.SendMessage + P.SendEmbeds + P.UploadFiles + P.React;

/** The layout; names in the server's language (Arabic first) */
export const LAYOUT = [
  {
    category: "homeCatQuran",
    channels: [
      { key: "welcome", name: "homeWelcomeRoom", readOnly: true },
      { key: "videos", name: "homeVideosRoom", readOnly: true },
      { key: "ayat", name: "homeAyatRoom", readOnly: true },
      { key: "azkar", name: "homeAzkarRoom", readOnly: true },
      { key: "duas", name: "homeDuasRoom", readOnly: true },
      { key: "prayer", name: "homePrayerRoom", readOnly: true },
    ],
  },
  {
    category: "homeCatShare",
    channels: [
      { key: "inbox", name: "homeInboxRoom", topic: "homeInboxTopic" },
      { key: "gallery", name: "homeGalleryRoom", readOnly: true },
      { key: "chat", name: "homeChatRoom" },
      { key: "quiz", name: "homeQuizRoom" },
    ],
  },
  {
    category: "homeCatRecite",
    channels: [
      { key: "panel", name: "homePanelRoom", readOnly: true },
      { key: "voice", name: "homeVoiceRoom", type: "Voice" },
    ],
  },
  {
    category: "homeCatStaff",
    private: true,
    channels: [
      { key: "dailyReview", name: "homeDailyReviewRoom", ownerOnly: true },
      { key: "subReview", name: "homeSubReviewRoom" },
    ],
  },
];

/**
 * Build what is missing in the home server and switch its features on.
 * @returns the home setting: { channels: { key: id }, role, welcome }
 */
export async function buildHome({ client, store, server, me, panels, stationFor, log = console, lang: asked = null, city = "Makkah", country = "Saudi Arabia", owner = false }) {
  const lang = store.get(server, "lang", null) ?? asked ?? "ar";
  if (!store.get(server, "lang", null)) store.set(server, "lang", lang);
  const home = store.get(server, "home", null) ?? { channels: {}, role: null, welcome: null };
  const info = await client.servers.fetch(server);
  const exists = new Set(info.channels ?? []);
  const roles = info.roles ?? {};
  const step = async (what, fn) => {
    try {
      return await fn();
    } catch (error) {
      log.warn?.(`[${server}] home: ${what}: ${error.message}`);
      return null;
    }
  };

  // the reviewers' role
  if (!home.role || !roles[home.role]) {
    const made = await step("reviewer role", () => client.roles.create(server, t("homeReviewerRole", lang)));
    if (made) {
      home.role = made.id;
      await step("reviewer role colour", () => client.roles.edit(server, made.id, { colour: "#C9A961" }));
    }
  }

  let made = 0;
  for (const group of LAYOUT) {
    const missing = group.channels.filter((c) => (owner || !c.ownerOnly) && (!home.channels[c.key] || !exists.has(home.channels[c.key])));
    if (!missing.length) continue;
    const category = await step(`category ${group.category}`, () => client.servers.ensureCategory(server, t(group.category, lang)));
    for (const c of missing) {
      const ch = await step(`room ${c.key}`, () => client.channels.create(server, {
        name: t(c.name, lang), type: c.type ?? "Text", category: category ?? undefined,
        ...(c.topic ? { description: t(c.topic, lang) } : {}),
      }));
      if (!ch) continue;
      const id = ch._id ?? ch.id;
      home.channels[c.key] = id;
      made += 1;
      // the bot may always write, post files and speak in its rooms
      await step(`rights ${c.key}`, () => client.channels.setMemberPermissions(id, me, WRITE + (c.type === "Voice" ? P.Connect + P.Speak : 0)));
      if (group.private) {
        await step(`private ${c.key}`, () => client.channels.setPermissions(id, "default", 0, P.ViewChannel));
        if (home.role) await step(`reviewers ${c.key}`, () => client.channels.setPermissions(id, home.role, WRITE, 0));
      } else if (c.readOnly) {
        await step(`read-only ${c.key}`, () => client.channels.setPermissions(id, "default", READ, P.SendMessage));
      } else if (c.type === "Voice") {
        // listen only: the recitation is the only voice
        await step(`listen-only ${c.key}`, () => client.channels.setPermissions(id, "default", P.ViewChannel + P.Connect, P.Speak));
      }
    }
  }
  store.set(server, "home", home);
  const ch = home.channels;

  // the features, once each (what an admin changes later with /setup stays)
  const once = (key, value) => {
    if (!store.get(server, key, null)) store.set(server, key, value);
  };
  if (ch.ayat) once("auto:ayat", { channel: ch.ayat, every: 720, role: null, last: 0 });
  if (ch.azkar) once("auto:azkar", { channel: ch.azkar, every: 360, role: null, last: 0 });
  if (ch.duas) once("auto:duas", { channel: ch.duas, every: 720, role: null, last: 0 });
  if (ch.prayer) {
    once("adhan", { channel: ch.prayer, city, country, method: 4, role: null, morningEvening: true });
    once("jumuah", { channel: ch.prayer, city, country, method: 4, role: null, khutbah: false });
  }
  if (ch.inbox && ch.subReview && ch.gallery) {
    store.set(server, "submissions", { inbox: ch.inbox, review: ch.subReview, gallery: ch.gallery, reviewRole: home.role, perDay: 3 });
  }
  if (ch.voice && !store.get(server, "voice", null)?.channelId) await step("recitation", () => stationFor(server).start(ch.voice));
  if (ch.panel && store.get(server, "panel", null)?.channel !== ch.panel) await step("panel", () => panels.post(server, ch.panel, true));

  // the welcome, once
  if (ch.welcome && !home.welcome) {
    const sent = await step("welcome", () => client.messages.send(ch.welcome, {
      content: t("homeWelcome", lang, {
        videos: `<#${ch.videos}>`, ayat: `<#${ch.ayat}>`, azkar: `<#${ch.azkar}>`, prayer: `<#${ch.prayer}>`,
        inbox: `<#${ch.inbox}>`, gallery: `<#${ch.gallery}>`, panel: `<#${ch.panel}>`, voice: `<#${ch.voice}>`, quiz: `<#${ch.quiz}>`,
      }),
    }));
    if (sent) {
      home.welcome = sent._id ?? sent.id ?? true;
      store.set(server, "home", home);
    }
  }
  log.info?.(`[${server}] home: ${made ? `${made} rooms made` : "all rooms in place"}`);
  // the rooms it should have and could not make (missing rights)
  home.missing = LAYOUT.flatMap((g) => g.channels).filter((c) => (owner || !c.ownerOnly) && !ch[c.key]).map((c) => c.key);
  return home;
}
